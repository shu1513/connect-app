package main

import (
	"testing"

	"github.com/livekit/protocol/livekit"
	lksdk "github.com/livekit/server-sdk-go/v2"
)

func TestGradeWord(t *testing.T) {
	cases := map[livekit.ConnectionQuality]string{
		livekit.ConnectionQuality_EXCELLENT: "excellent",
		livekit.ConnectionQuality_GOOD:      "good",
		livekit.ConnectionQuality_POOR:      "poor",
		livekit.ConnectionQuality_LOST:      "lost",
		livekit.ConnectionQuality(99):       "",
	}
	for quality, want := range cases {
		if got := gradeWord(quality); got != want {
			t.Errorf("gradeWord(%v) = %q, want %q", quality, got, want)
		}
	}
}

func TestOutboxHandsOutBatchesInOrder(t *testing.T) {
	out := &outbox{}
	for i := 0; i < batchMost+3; i++ {
		out.add(line{Seq: i})
	}
	out.addFault(fault{Call: "c", About: "a", What: "media_arrived"})

	first, faults := out.take()
	if len(first) != batchMost || first[0].Seq != 0 || first[batchMost-1].Seq != batchMost-1 {
		t.Fatalf("the first batch should hold the first %d lines in order, got %d", batchMost, len(first))
	}
	if len(faults) != 1 {
		t.Fatalf("the fault should come with the first batch, got %d", len(faults))
	}

	// A batch that could not be sent goes back to the front.
	out.putBack(first, faults)
	again, faultsAgain := out.take()
	if len(again) != batchMost || again[0].Seq != 0 || len(faultsAgain) != 1 {
		t.Fatalf("a batch put back should be handed out again first, got %d lines starting at %d", len(again), again[0].Seq)
	}
	rest, none := out.take()
	if len(rest) != 3 || rest[0].Seq != batchMost || len(none) != 0 {
		t.Fatalf("the rest should follow, got %d lines", len(rest))
	}
	if empty, _ := out.take(); len(empty) != 0 {
		t.Fatalf("nothing should be left, got %d", len(empty))
	}
}

func TestOutboxDropsTheOldestWhenFull(t *testing.T) {
	out := &outbox{}
	for i := 0; i < queueMost+10; i++ {
		out.add(line{Seq: i})
	}
	if len(out.lines) != queueMost {
		t.Fatalf("the queue should hold at most %d lines, holds %d", queueMost, len(out.lines))
	}
	if out.lines[0].Seq != 10 {
		t.Fatalf("the oldest lines should go first, the queue starts at %d", out.lines[0].Seq)
	}
}

// The app reads a batch as two lists. An empty one must be written as a list, never as "null".
func TestBatchBodyAlwaysHoldsTwoLists(t *testing.T) {
	if got := string(batchBody(nil, nil)); got != `{"faults":[],"grades":[]}` {
		t.Fatalf("an empty batch is written as %s", got)
	}
	one := []line{{Call: "c", About: "a", Grade: "good", Score: 2.5, Session: "0123456789abcdef", Seq: 1, At: 1800000000000}}
	want := `{"faults":[],"grades":[{"call":"c","about":"a","grade":"good","score":2.5,"session":"0123456789abcdef","seq":1,"at":1800000000000}]}`
	if got := string(batchBody(one, nil)); got != want {
		t.Fatalf("a batch with one line is written as %s", got)
	}
}

func TestForgetKeepsAPersonWhoIsBackOnANewConnection(t *testing.T) {
	older, newer := &lksdk.RemoteParticipant{}, &lksdk.RemoteParticipant{}
	s := &session{people: map[string]*person{"tom": {of: newer, taken: "TR_new"}}}
	// The word that the old connection left arrives after the new one was signed up for.
	s.forget("tom", older)
	if s.people["tom"] == nil || s.people["tom"].taken != "TR_new" {
		t.Fatal("the late word about the old connection removed the note about the new one")
	}
	s.forget("tom", newer)
	if s.people["tom"] != nil {
		t.Fatal("the note about a connection that left was kept")
	}
}
