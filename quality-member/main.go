// The hidden member (plans/77-bad-connection-refund.md, "The hidden member").
//
// A small program of its own, not part of the website and not part of the always-on helper. It
// joins each call's room at the video service as a member the two people are not shown, is told
// by the video service how good each person's connection is, and passes "this call, this person,
// this grade, this time" to the app. That is all it does.
//
// What it never does: it sends no picture, sound or message into a call; it signs up for one
// stream of each person only because the video service tells a member about nobody else, and it
// signs up with that stream switched off; whatever still arrives is read into one small buffer
// that is overwritten at once, and is never opened, kept or passed on. This file has no part
// that could play or save sound or picture.
//
// It holds no key of the video service and no database password: only the app's address and
// one secret for the app's two private addresses. Every rule about which call it may be in is
// the app's (src/lib/quality-member/calls.ts). With the app's switch "off" the app names no
// call, and this program leaves every room and joins none.
//
// It is written in Go because the video service's Go kit can switch a signed-up stream off and
// the kit for the website's own language cannot (checked 3 December 2026).
package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/livekit/protocol/livekit"
	lksdk "github.com/livekit/server-sdk-go/v2"
	"github.com/pion/webrtc/v4"
)

const (
	// How often the app is asked "which calls should I be in right now?", and how often grades are sent to it.
	pollEvery = 5 * time.Second
	// The video service speaks only when a grade changes. So each person's grade is repeated to the app this
	// often for as long as it still holds; the app counts a grade only while it keeps being confirmed.
	confirmEvery = 30 * time.Second
	// The video service sends 5 seconds of its own empty filler when a sign-up starts, and then nothing. Anything
	// that still arrives this long after a sign-up means the stream is not off: the sign-up is dropped at once.
	guardAfter = 10 * time.Second
	// With no real person in the room for this long, the program leaves.
	aloneFor = 20 * time.Second
	// After a connection to a room ended, the program stays away from that call this long, so it can never
	// join and leave an empty room in a quick loop.
	waitAfterEnd = 20 * time.Second
	// After a stumble of its own connection it leaves and joins afresh, sooner: a fresh member is told every
	// grade again, while one that only picked its old connection up could have missed a change.
	waitAfterStumble = 3 * time.Second
	// If the app has not answered for this long, the program leaves every room: it can no longer know the switch.
	appSilentFor = 60 * time.Second
	// The most lines kept while the app cannot be reached, and the most sent at once.
	queueMost = 5000
	batchMost = 400
)

// One grade of one person at one moment, as the app's second private address takes it.
type line struct {
	Call    string  `json:"call"`
	About   string  `json:"about"`
	Grade   string  `json:"grade"`
	Score   float32 `json:"score"`
	Session string  `json:"session"`
	Seq     int     `json:"seq"`
	At      int64   `json:"at"`
}

// A sign-up the program gave up, for the founder to know about.
type fault struct {
	Call  string `json:"call"`
	About string `json:"about"`
	What  string `json:"what"`
}

// gradeWord turns the video service's grade into the app's word. "" for anything that is not a grade.
func gradeWord(quality livekit.ConnectionQuality) string {
	switch quality {
	case livekit.ConnectionQuality_EXCELLENT:
		return "excellent"
	case livekit.ConnectionQuality_GOOD:
		return "good"
	case livekit.ConnectionQuality_POOR:
		return "poor"
	case livekit.ConnectionQuality_LOST:
		return "lost"
	}
	return ""
}

// ---------------------------------------------------------------------------
// What waits to be sent to the app
// ---------------------------------------------------------------------------

type outbox struct {
	mu     sync.Mutex
	lines  []line
	faults []fault
}

func (o *outbox) add(l line) {
	o.mu.Lock()
	defer o.mu.Unlock()
	o.lines = append(o.lines, l)
	// The app cannot be reached and the queue is full: the oldest lines go. A hole in the record is "unknown".
	if extra := len(o.lines) - queueMost; extra > 0 {
		o.lines = append([]line(nil), o.lines[extra:]...)
	}
}

func (o *outbox) addFault(f fault) {
	o.mu.Lock()
	defer o.mu.Unlock()
	if len(o.faults) < batchMost {
		o.faults = append(o.faults, f)
	}
}

// take hands out the next batch and removes it from the queue.
func (o *outbox) take() ([]line, []fault) {
	o.mu.Lock()
	defer o.mu.Unlock()
	n := min(len(o.lines), batchMost)
	lines, faults := o.lines[:n:n], o.faults
	o.lines, o.faults = append([]line(nil), o.lines[n:]...), nil
	return lines, faults
}

// putBack returns a batch that could not be sent to the front of the queue.
func (o *outbox) putBack(lines []line, faults []fault) {
	o.mu.Lock()
	defer o.mu.Unlock()
	o.lines = append(append([]line(nil), lines...), o.lines...)
	if extra := len(o.lines) - queueMost; extra > 0 {
		o.lines = append([]line(nil), o.lines[extra:]...)
	}
	o.faults = append(append([]fault(nil), faults...), o.faults...)
}

// ---------------------------------------------------------------------------
// The app's two private addresses
// ---------------------------------------------------------------------------

type listedCall struct {
	Call string  `json:"call"`
	Room string  `json:"room"`
	Pass *string `json:"pass"`
}

type answer struct {
	URL   string       `json:"url"`
	Calls []listedCall `json:"calls"`
}

type app struct {
	base   string
	secret string
	http   *http.Client
}

func (a *app) ask(ctx context.Context, method, path string, body io.Reader) (*http.Response, error) {
	request, err := http.NewRequestWithContext(ctx, method, a.base+path, body)
	if err != nil {
		return nil, err
	}
	request.Header.Set("Authorization", "Bearer "+a.secret)
	if body != nil {
		request.Header.Set("Content-Type", "application/json")
	}
	return a.http.Do(request)
}

// calls asks "which calls should I be in right now?".
func (a *app) calls(ctx context.Context) (answer, error) {
	var got answer
	response, err := a.ask(ctx, http.MethodGet, "/api/quality-member/calls", nil)
	if err != nil {
		return got, err
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return got, fmt.Errorf("the app answered %d", response.StatusCode)
	}
	return got, json.NewDecoder(io.LimitReader(response.Body, 4<<20)).Decode(&got)
}

// flush sends what is waiting. A batch the app could not take right now is kept for the next time.
// batchBody writes one batch the way the app reads it: two lists, each of them a list even when it is empty.
// (An empty list of Go's own would be written as "null", and the app refuses that as unreadable.)
func batchBody(lines []line, faults []fault) []byte {
	if lines == nil {
		lines = []line{}
	}
	if faults == nil {
		faults = []fault{}
	}
	body, _ := json.Marshal(map[string]any{"grades": lines, "faults": faults})
	return body
}

func (a *app) flush(ctx context.Context, out *outbox) {
	for {
		lines, faults := out.take()
		if len(lines) == 0 && len(faults) == 0 {
			return
		}
		body := batchBody(lines, faults)
		response, err := a.ask(ctx, http.MethodPost, "/api/quality-member/grades", bytes.NewReader(body))
		if err != nil {
			out.putBack(lines, faults)
			log.Printf("the grades could not be sent, will try again: %v", err)
			return
		}
		response.Body.Close()
		switch {
		case response.StatusCode == http.StatusOK:
		case response.StatusCode == http.StatusBadRequest:
			// The app will never take this batch, so sending it again is no use.
			log.Printf("the app refused a batch of %d lines as unreadable; it is dropped", len(lines))
		default:
			out.putBack(lines, faults)
			log.Printf("the app answered %d to the grades, will try again", response.StatusCode)
			return
		}
	}
}

// ---------------------------------------------------------------------------
// One call
// ---------------------------------------------------------------------------

type person struct {
	// of: the connection this note is about. Someone who drops and comes back is a new connection to the kit.
	of    *lksdk.RemoteParticipant
	grade string
	score float32
	// known: the video service has told us this person's grade while we were signed up for them.
	known bool
	// taken: the number of the one stream we are signed up for, or "".
	taken string
	// since: when the sign-up was sent. The guard counts its ten seconds from here.
	since time.Time
}

// gaveUp holds "call|person" for every sign-up that was given up. There is no second sign-up for that person in
// that call: not when they leave and come back, and not when this program joins the call afresh.
var gaveUp sync.Map

func gaveUpKey(call, identity string) string { return call + "|" + identity }

type session struct {
	call string
	id   string
	out  *outbox

	mu     sync.Mutex
	room   *lksdk.Room
	people map[string]*person
	seq    int

	ended   chan struct{}
	endOnce sync.Once
	// How long to stay away from this call after the connection ended.
	wait time.Duration
}

func newSessionID() string {
	raw := make([]byte, 8)
	if _, err := rand.Read(raw); err != nil {
		panic(err)
	}
	return hex.EncodeToString(raw)
}

// join connects to one call's room with the pass the app handed out. "Sign up for everything" is turned off.
func join(url, pass, call string, out *outbox) (*session, error) {
	s := &session{call: call, id: newSessionID(), out: out, people: map[string]*person{}, ended: make(chan struct{})}
	callbacks := &lksdk.RoomCallback{
		ParticipantCallback: lksdk.ParticipantCallback{
			OnTrackPublished:   func(_ *lksdk.RemoteTrackPublication, rp *lksdk.RemoteParticipant) { s.take(rp) },
			OnTrackUnpublished: func(pub *lksdk.RemoteTrackPublication, rp *lksdk.RemoteParticipant) { s.released(pub, rp) },
			OnTrackSubscribed: func(track *webrtc.TrackRemote, pub *lksdk.RemoteTrackPublication, rp *lksdk.RemoteParticipant) {
				go s.guard(track, pub, rp)
			},
			OnConnectionQualityChanged: func(update *livekit.ConnectionQualityInfo, p lksdk.Participant) { s.graded(update, p) },
		},
		OnParticipantDisconnected: func(rp *lksdk.RemoteParticipant) { s.forget(rp.Identity(), rp) },
		OnReconnecting:            func() { s.end(waitAfterStumble, "its own connection stumbled") },
		// The grades come over the signal line. While only that line is down a change can be missed too.
		OnSignalReconnecting:     func() { s.end(waitAfterStumble, "its own connection stumbled") },
		OnDisconnectedWithReason: func(reason lksdk.DisconnectionReason) { s.end(waitAfterEnd, string(reason)) },
	}
	room := lksdk.NewRoom(callbacks)
	if err := room.JoinWithToken(url, pass, lksdk.WithAutoSubscribe(false), lksdk.WithConnectTimeout(10*time.Second)); err != nil {
		// A room that was never joined still has workers of the kit running: stop them.
		room.Disconnect()
		return nil, err
	}
	s.mu.Lock()
	s.room = room
	s.mu.Unlock()
	select {
	case <-s.ended:
		// It ended while it was still connecting.
		room.Disconnect()
		return s, nil
	default:
	}
	for _, rp := range room.GetRemoteParticipants() {
		s.take(rp)
	}
	go s.run()
	log.Printf("call %s: joined", call)
	return s, nil
}

// take signs up for one stream of a real person: their sound, or their picture when they have no sound.
// The stream is switched off before the sign-up is sent, on the same line, so the video service knows it is
// off before the sign-up exists.
func (s *session) take(rp *lksdk.RemoteParticipant) {
	if rp.Kind() != lksdk.ParticipantStandard {
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	who := s.people[rp.Identity()]
	if who == nil || who.of != rp {
		// First sight, or the same person on a new connection: nothing of the old one carries over.
		who = &person{of: rp}
		s.people[rp.Identity()] = who
	}
	if _, yes := gaveUp.Load(gaveUpKey(s.call, rp.Identity())); yes || who.taken != "" {
		return
	}
	var chosen *lksdk.RemoteTrackPublication
	for _, publication := range rp.TrackPublications() {
		remote, ok := publication.(*lksdk.RemoteTrackPublication)
		if !ok {
			continue
		}
		if remote.Kind() == lksdk.TrackKindAudio {
			chosen = remote
			break
		}
		if chosen == nil && remote.Kind() == lksdk.TrackKindVideo {
			chosen = remote
		}
	}
	if chosen == nil {
		return
	}
	chosen.SetEnabled(false)
	if chosen.IsEnabled() {
		return
	}
	if err := chosen.SetSubscribed(true); err != nil {
		log.Printf("call %s: a sign-up could not be sent: %v", s.call, err)
		return
	}
	who.taken, who.since = chosen.SID(), time.Now()
}

// released: the stream we were signed up for is gone (the person switched it off). Their grade is no longer
// confirmed, and another stream of theirs is taken if there is one.
func (s *session) released(pub *lksdk.RemoteTrackPublication, rp *lksdk.RemoteParticipant) {
	s.mu.Lock()
	who := s.people[rp.Identity()]
	mine := who != nil && who.taken == pub.SID()
	if mine {
		who.taken, who.known = "", false
	}
	s.mu.Unlock()
	if mine {
		s.take(rp)
	}
}

// guard counts what arrives on a signed-up stream, and reads nothing of it. Each packet lands in the same
// small buffer and is overwritten by the next. Anything that still arrives after the video service's own
// filler means the stream is not off: the sign-up is dropped and the app is told.
func (s *session) guard(track *webrtc.TrackRemote, pub *lksdk.RemoteTrackPublication, rp *lksdk.RemoteParticipant) {
	// The ten seconds count from the sign-up, not from the first thing that arrives: something that only starts
	// to arrive later is caught at once.
	since := time.Now()
	s.mu.Lock()
	if who := s.people[rp.Identity()]; who != nil && who.taken == pub.SID() && !who.since.IsZero() {
		since = who.since
	}
	s.mu.Unlock()
	buffer := make([]byte, 1500)
	for {
		if _, _, err := track.Read(buffer); err != nil {
			return
		}
		if time.Since(since) > guardAfter {
			break
		}
	}
	s.mu.Lock()
	who := s.people[rp.Identity()]
	gaveUp.Store(gaveUpKey(s.call, rp.Identity()), true)
	if who != nil {
		who.taken, who.known = "", false
	}
	s.mu.Unlock()
	if err := pub.SetSubscribed(false); err != nil {
		// The sign-up could not be taken back: leave the room altogether.
		s.end(waitAfterEnd, "a sign-up could not be dropped")
	}
	s.out.addFault(fault{Call: s.call, About: rp.Identity(), What: "media_arrived"})
	log.Printf("call %s: something kept arriving on a stream that was switched off; that sign-up is dropped", s.call)
}

// graded: the video service told us a grade. Kept only for a real person we are signed up for.
func (s *session) graded(update *livekit.ConnectionQualityInfo, p lksdk.Participant) {
	word := gradeWord(update.GetQuality())
	if word == "" || p.Kind() != lksdk.ParticipantStandard {
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	who := s.people[p.Identity()]
	if who == nil || who.taken == "" {
		return
	}
	who.grade, who.score, who.known = word, update.GetScore(), true
	s.say(p.Identity(), who)
}

// say queues one line. The caller holds the lock.
func (s *session) say(identity string, who *person) {
	s.seq++
	s.out.add(line{Call: s.call, About: identity, Grade: who.grade, Score: who.score, Session: s.id, Seq: s.seq, At: time.Now().UnixMilli()})
}

// forget drops the note about a connection that left. The kit tells us of a leaving late and out of line:
// when the person is already back on a new connection, the note is about that one, and it stays.
func (s *session) forget(identity string, left *lksdk.RemoteParticipant) {
	s.mu.Lock()
	if who := s.people[identity]; who != nil && who.of == left {
		delete(s.people, identity)
	}
	s.mu.Unlock()
}

func (s *session) realPeople() int {
	s.mu.Lock()
	room := s.room
	s.mu.Unlock()
	count := 0
	if room != nil {
		for _, rp := range room.GetRemoteParticipants() {
			if rp.Kind() == lksdk.ParticipantStandard {
				count++
			}
		}
	}
	return count
}

// run repeats each known grade while it holds, and leaves once no real person is in the room any more.
func (s *session) run() {
	confirm := time.NewTicker(confirmEvery)
	second := time.NewTicker(time.Second)
	defer confirm.Stop()
	defer second.Stop()
	var alone time.Time
	for {
		select {
		case <-s.ended:
			return
		case <-confirm.C:
			select {
			case <-s.ended:
				return
			default:
			}
			s.mu.Lock()
			for identity, who := range s.people {
				if who.known && who.taken != "" {
					s.say(identity, who)
				}
			}
			s.mu.Unlock()
		case now := <-second.C:
			if s.realPeople() > 0 {
				alone = time.Time{}
			} else if alone.IsZero() {
				alone = now
			} else if now.Sub(alone) > aloneFor {
				s.end(waitAfterEnd, "nobody is in the room")
				return
			}
		}
	}
}

// end leaves the room for good. A call is joined again only through a new session, and only if the app still names it.
func (s *session) end(wait time.Duration, why string) {
	s.endOnce.Do(func() {
		s.wait = wait
		close(s.ended)
		s.mu.Lock()
		room := s.room
		s.mu.Unlock()
		if room != nil {
			go room.Disconnect()
		}
		log.Printf("call %s: left (%s)", s.call, why)
	})
}

// ---------------------------------------------------------------------------

func main() {
	base := strings.TrimRight(os.Getenv("CONNECT_APP_URL"), "/")
	secret := os.Getenv("QUALITY_MEMBER_SECRET")
	if base == "" || len(secret) < 32 {
		log.Fatal("Set CONNECT_APP_URL (the app's address) and QUALITY_MEMBER_SECRET (the same secret as on the app's server, 32 characters or more).")
	}
	connect := &app{base: base, secret: secret, http: &http.Client{Timeout: 10 * time.Second}}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	out := &outbox{}
	sessions := map[string]*session{}
	notBefore := map[string]time.Time{}
	lastAnswer := time.Now()
	tick := time.NewTicker(pollEvery)
	defer tick.Stop()
	log.Printf("the hidden member's program is running; it asks %s every %s", base, pollEvery)

	for {
		for call, s := range sessions {
			select {
			case <-s.ended:
				delete(sessions, call)
				notBefore[call] = time.Now().Add(s.wait)
			default:
			}
		}

		named, err := connect.calls(ctx)
		if err != nil {
			log.Printf("the app could not be asked: %v", err)
			if time.Since(lastAnswer) > appSilentFor {
				for _, s := range sessions {
					s.end(waitAfterEnd, "the app has not answered for a minute")
				}
			}
		} else {
			lastAnswer = time.Now()
			listed := map[string]bool{}
			for _, one := range named.Calls {
				listed[one.Call] = true
				if _, in := sessions[one.Call]; in || one.Pass == nil || time.Now().Before(notBefore[one.Call]) {
					continue
				}
				s, err := join(named.URL, *one.Pass, one.Call, out)
				if err != nil {
					log.Printf("call %s: could not join: %v", one.Call, err)
					notBefore[one.Call] = time.Now().Add(waitAfterEnd)
					continue
				}
				sessions[one.Call] = s
			}
			for call, s := range sessions {
				if !listed[call] {
					s.end(waitAfterEnd, "the app no longer names this call")
				}
			}
			for call, until := range notBefore {
				if !listed[call] && time.Now().After(until) {
					delete(notBefore, call)
				}
			}
		}

		connect.flush(ctx, out)

		select {
		case <-ctx.Done():
			for _, s := range sessions {
				s.end(0, "the program is stopping")
			}
			last, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			connect.flush(last, out)
			cancel()
			// A moment for the rooms to be left properly.
			time.Sleep(500 * time.Millisecond)
			return
		case <-tick.C:
		}
	}
}
