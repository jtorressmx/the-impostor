/**
 * Receives public frames from the phone and reconnects after missed heartbeats.
 * @param receive Handles the latest event or a disconnection notice.
 * @returns A function that closes the spectator connection.
 */
export function subscribe(receive: (frame: string | null) => void): () => void {
   let stream: EventSource;
   let watchdog: ReturnType<typeof setTimeout>;

   /**
    * Cancels automatic reconnects and releases the connection. Takes no input.
    * @returns Nothing.
    */
   function close(): void {
      clearTimeout(watchdog);
      stream.close();
   }

   /**
    * Reopens the connection if the host stops sending heartbeats. Takes no input.
    * @returns Nothing.
    */
   function resetWatchdog(): void {
      clearTimeout(watchdog);
      watchdog = setTimeout(() => {
         close();
         receive(null);
         connect();
      }, 12000);
   }

   /**
    * Opens one event stream at the session origin. Takes no input.
    * @returns Nothing.
    */
   function connect(): void {
      stream = new EventSource('/events');
      stream.onerror = () => receive(null);
      stream.onmessage = (event: MessageEvent<string>) => {
         resetWatchdog();
         receive(event.data);
      };
      resetWatchdog();
   }

   connect();
   return close;
}
