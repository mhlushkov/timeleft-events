# Event Discovery

## Testing deep links in Expo Go

With `npm start` running and the app open in the iOS simulator: `xcrun simctl openurl booted "exp://127.0.0.1:8081/--/event/evt_1"`

## Open questions

- **How fresh does availability need to be?** The events endpoint is cached for an hour (`Cache-Control: public,max-age=3600`).
  The app revalidates on every fetch (`max-age=0`, so a 304 when nothing changed) and treats data as fresh for 60s,
  but the CDN can still serve spots left that are up to an hour old.
- **Is there a booking cut-off before an event starts?** The app shows an event as bookable until it starts.
  If bookings close earlier (e.g. 24h before), the list and detail should show that.
- **The real availability check belongs on the server, at booking.** What the app shows is a hint from a cached list;
  the booking request must confirm a spot is still free and reject it otherwise.
- **Waitlist for full events?** A full event can still be shared, but the message can only say it's full and point
  to other events. A waitlist would give a friend something to do with the link.
