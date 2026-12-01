"use client";

import "@aws-amplify/ui-react/styles.css";
import { FaceLivenessDetector } from "@aws-amplify/ui-react-liveness";
import { Amplify } from "aws-amplify";

/**
 * Amazon's ready-made screen for "is a live person in front of the camera" (plans/62-stand-in-hosts.md, part 4).
 * It films the face for a few seconds and sends the video straight from this browser to Amazon Rekognition.
 * Nothing of it goes to Connect's server, which asks Amazon for the result afterwards.
 *
 * The browser needs short-lived Amazon keys to send the video. It gets them from a Cognito identity pool as a
 * guest: the pool's guest role may do one thing only, send the video of a check that our server started.
 *
 * Loaded only on the check's page, and only in the browser (it is large, and uses the camera).
 */
export default function Liveness(props: { sessionId: string; region: string; identityPoolId: string; onDone: () => Promise<void>; onStopped: () => void }) {
  // Told again each time it is drawn: the setting is the same every time, and nothing else on the site uses Amplify.
  Amplify.configure({ Auth: { Cognito: { identityPoolId: props.identityPoolId, allowGuestAccess: true } } });
  return <FaceLivenessDetector sessionId={props.sessionId} region={props.region} onAnalysisComplete={props.onDone} onUserCancel={props.onStopped} onError={props.onStopped} />;
}
