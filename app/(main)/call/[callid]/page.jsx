import { Suspense } from "react";
import { redirect, notFound } from "next/navigation";
import { getCallData } from "@/actions/call";
import CallRoom from "./_components/CallRoom";

export default function CallPage({ params }) {
  return (
    <Suspense
      fallback={
        <div
          className="min-h-screen bg-black flex items-center justify-center"
          aria-hidden
        >
          <div className="h-8 w-48 animate-pulse rounded bg-white/10" />
        </div>
      }
    >
      <CallContent params={params} />
    </Suspense>
  );
}

async function CallContent({ params }) {
  const { callid } = await params;

  const result = await getCallData(callid);

  if (result.error === "Unauthorized") {
    redirect("/");
  }
  if (result.error === "Call not found") {
    notFound();
  }
  if (result.error === "Forbidden") {
    redirect("/");
  }

  const { token, isInterviewer, currentUser, booking } = result;

  return (
    <CallRoom
      callId={callid}
      token={token}
      apiKey={process.env.NEXT_PUBLIC_STREAM_API_KEY}
      currentUser={currentUser}
      booking={booking}
      isInterviewer={isInterviewer}
    />
  );
}
