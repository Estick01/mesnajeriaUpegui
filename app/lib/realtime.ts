import { useEffect, useRef } from "react";
import { getOperationsWebSocketUrl } from "./api";
import { useAuth } from "./auth";

export function useOperationsRoom(room: string | null, onEvent: (event: any) => void) {
  const { session, status } = useAuth();
  const eventRef = useRef(onEvent);

  useEffect(() => {
    eventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (status !== "authenticated" || !session?.token || !room) {
      return;
    }

    const url = getOperationsWebSocketUrl(session.token);
    if (!url) {
      return;
    }

    const socket = new WebSocket(url);

    socket.onopen = () => {
      socket.send(JSON.stringify({ type: "join", room }));
    };

    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data as string);
        eventRef.current(payload);
      } catch {
        // Ignore malformed events to keep UI resilient.
      }
    };

    return () => {
      try {
        socket.send(JSON.stringify({ type: "leave", room }));
      } catch {
        // Best-effort room cleanup.
      }
      socket.close();
    };
  }, [room, session?.token, status]);
}
