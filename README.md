# Smite Manager

En platform til esports hold i Smite. Hold kan oprette sig, invitere spillere og planlægge scrims mod hinanden. Spillerne kan skrive, hvornår de ikke kan spille, og kaptajnen kan se konflikter i holdets kalender.

Backend: Node, Express, express-session, bcrypt, socket.io og SQLite (node:sqlite).
Frontend: Svelte 5, svelte-routing og socket.io-client.

## Features

* Login og register med sessions, bcrypt, rate limit og velkomstmail
* Game accounts med rank (unranked til master, rating fra master), position og main konto
* Hold: opret, omdøb og slet. Kaptajnen inviterer spillere, og spilleren accepterer selv
* Find hold, der mangler en bestemt position
* Scrims: send en invitation til et andet hold, accepter eller afvis, aflys
* Holdkalender med scrims og spillernes fravær. Scrims, hvor en spiller er væk, bliver markeret
* Live beskeder med socket.io: scrim invitationer, svar, aflysninger, holdinvitationer og besked til hele holdet, når en scrim er aftalt
* "Looking for duo" på hver konto
* Forside med dine hold og din næste scrim, eller hold og spillere, der søger duo, når man ikke er logget ind

## Server

```
cd server
npm install
```

Opret en `.env` fil i `server` ud fra `.env.example`:

```
PORT=
SESSION_KEY=
```

Opret databasen med testdata og start serveren:

```
npm run create-database
npm run start-dev
```

## Client

```
cd client
npm install
npm run dev
```

Klienten kører på http://localhost:5173.

## Testbrugere

| Username | Password | Konti | Hold |
|---|---|---|---|
| Tobias | hunter12 | TobiJungle (master 2100), TobiSmurf (gold) | kaptajn på TryHard |
| Sventheman | sven123 | SvenMid (diamond), SvenSupport (gold) | kaptajn på Donkey Hoof |
| Fiethegirl | fie123 | FieSupport (platinum), FieGoldie (gold) | spiller på TryHard |
| bodildhansen | bodild123 | BodildSolo (unranked) | intet hold, har en invitation fra TryHard |

## Sådan prøver man de vigtigste features

Brug to browservinduer, fx et normalt og et privat, så man kan være logget ind som to brugere på samme tid.

1. **Live scrims:** log ind som Tobias og Sventheman. Tobias sender en scrim request fra Scrims siden, og Sven får en besked med det samme.
2. **Konflikter:** Fiethegirl er væk den 20. februar 2027 fra 17 til 23. Åbn TryHard som Tobias, og gå til februar 2027 i kalenderen. Scrimmen den 20. er markeret med rødt.
3. **Besked til hele holdet:** Fiethegirl står på TryHard, og Sventheman accepterer scrimmen den 20. Fie får en besked, og hendes kalender opdaterer sig selv.
4. **Holdinvitation:** log ind som bodildhansen, og accepter invitationen fra TryHard på Profile.

## Velkomstmail

Når en bruger registrerer sig, sendes en velkomstmail via Ethereal (en testmailserver). Mailen sendes ikke rigtigt ud. Serveren skriver i stedet et `Preview URL` i terminalen, hvor mailen kan ses.
