# Plan 174: the call takes the whole window

**The founder, 24 December 2026**, looking at a call on the website: "can the other person's face take up the entire
screen (with my face down on the right hand corner) so no black frames around. when you tab the screen on the phone
or move the mouse then those options (such as microphone, camera, message) appear, just like facetime?" Asked about a
picture that is upright while the screen is wide: "you can do soft sides". And: "the 2 minute count down does appear on
the screen without mouse moving or taping yes?", "… along with the add more time options yes?" (Yes to both.)

**Built on 24 December 2026**, on the website. The phone apps already look like this; nothing changed in them.

## Today

On the website a call is a box on a page. Above it stand the title "Call with Sam", three links ("My calls",
"Results", "The rules") and a line with the call's time and its price. The box takes 72% of the window's height. Inside
it the other person's picture has a dark frame, and the row of buttons keeps a strip of its own under the picture, also
while the buttons are out of sight. A picture taken upright is shown whole, with wide dark bars left and right.

## The change

For as long as a person is in the call (from "Join call" until the call is left or over):

- **The call covers the whole browser window.** The title, the three links and the time-and-price line are not shown,
  and cannot be reached with a mouse, a keyboard or a screen reader. The page does not scroll. Before joining and after
  the call the page is as it was. *(The founder's. That the links go during the call: shown to him in pictures.)*
- **The other person fills the window edge to edge**, cut at the edges where their picture has another shape than the
  window. One's own picture stays small in the bottom right corner and can still be moved. *(The founder's.)*
- **Soft sides.** An upright picture on a window that is wider than tall is shown whole, and a blurred copy of it
  fills the sides. Cut to fill, only the part from the eyes to the chin would be left. A wide picture on an upright
  phone is cut to fill. A shared screen is always shown whole. *(Soft sides: the founder's. The rest: mine.)*
- **The buttons lie over the bottom of the picture** and come and go as before (mouse move or tap, 4 seconds; they stay
  while a chat line was not read). They keep no room of their own. While they are in sight, a small picture in a
  bottom corner stands above them. *(The founder's; the details mine.)*
- **What comes by itself, with no mouse move and no tap** lies over the top left of the picture on a dark box: the
  countdown of the last 2 minutes; for the customer the choices to add time with their prices; for the host the box
  "Sam asks for 10 more minutes" with "Accept" and "Decline"; what became of a request; and why a call that is paid for
  afterwards is ending. Nothing about when these come has changed. *(The founder's: that they come by themselves.)*
- **The small clock button** stands at the top left and comes and goes with the row of buttons. A press shows the time
  left for 6 seconds, as before. *(Mine.)*
- **The chat.** On a computer it is a column on the right and the picture fills the rest. On a phone it covers the
  picture; the row of buttons stays under it for as long as it is open, and the countdown and "add time" lie over it, so
  that someone who is typing still sees the time run out. *(Mine; Astra's point.)*
- **No name on the large picture.** One knows whom one is talking to. While their camera is off the dark box keeps
  the name, and a muted microphone keeps its sign. *(Mine.)*
- **A phone held sideways:** the picture reaches the screen's edges beside the notch; buttons, boxes and the small
  picture keep clear of it. *(Mine.)*

No words on the screen were added or changed.

## Not built, and why

- **The browser's own "full screen"** (which also hides the browser's bars). It needs a press of its own and leaves on
  Escape; the founder asked for the window to be filled. Can be added as one more button if wanted.
- **The call's price and the link "The rules" on demand during the call.** Astra's point: for a paid call they could
  come together with the buttons. Not built, because every sentence on the call screen is the founder's to decide. They
  stand on the page before joining and after the call, and the prices of added time are shown when it is offered. Noted
  for the lawyer (docs/for-the-lawyer.md, section 121).
- **The phone apps.** They already fill the screen, cut the picture to fill and hide the buttons, and they are locked
  upright (`mobile/app.json`), so an upright picture on a wide screen cannot happen there.
- **A small picture the person moved to the top left** can stand under the countdown's box in the last 2 minutes. It
  can be dragged away.

## Astra's read of the code

One serious fault and four small ones, all taken. On a phone the red button's two choices opened behind the open
chat (now over it, with the lists of cameras and microphones). The box "add time" covered the first chat lines on a
phone (the list now begins under it). A small picture made large could reach out of the top on a phone held sideways.
The clock's button did not stay in every case the row of buttons stays in. The lawyer's section said the links are
there "before and after" too broadly.

## Astra's read of the idea (before building)

It agreed with the change. Taken: fill the window rather than the browser's full-screen mode; a shared screen always
whole; buttons and clock over the picture instead of a strip of their own; the countdown, "add time" and the host's
request box independent of the hiding buttons, and over the open chat on a phone; the page behind out of reach of a
keyboard and a screen reader; keep clear of a phone's notch. Its two questions for the founder: whole face or no
borders for a badly fitting picture (answered: soft sides), and the price on demand (see "Not built").
