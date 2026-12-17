import db from "./connection.js";

const createMode = process.argv.includes("--create-database");

if (createMode) {
    db.exec("DROP TABLE IF EXISTS unavailability");
    db.exec("DROP TABLE IF EXISTS team_invites");
    db.exec("DROP TABLE IF EXISTS scrims");
    db.exec("DROP TABLE IF EXISTS game_accounts");
    db.exec("DROP TABLE IF EXISTS teams");
    db.exec("DROP TABLE IF EXISTS users");
};

db.exec(
    `CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email VARCHAR(50) NOT NULL UNIQUE,
        username VARCHAR(50) NOT NULL UNIQUE,
        password TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teams (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name VARCHAR(255) NOT NULL UNIQUE,
        captain_id INTEGER NOT NULL,
        FOREIGN KEY (captain_id) REFERENCES users (id)
    );

    CREATE TABLE IF NOT EXISTS game_accounts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        team_id INTEGER,
        ign VARCHAR(255) NOT NULL UNIQUE,
        rank TEXT NOT NULL DEFAULT 'unranked'
            CHECK ( rank IN ('unranked', 'bronze', 'silver', 'gold', 'platinum', 'diamond', 'master') ),
        rating INTEGER CHECK ( rating IS NULL OR rating >= 0 ),
        position TEXT CHECK ( position IN ('solo', 'jungle', 'mid', 'adc', 'support') ),
        is_main BOOLEAN DEFAULT 0,
        looking_for_duo BOOLEAN NOT NULL DEFAULT 0,
        CHECK ( (rank = 'master') = (rating IS NOT NULL) ),
        FOREIGN KEY (user_id) REFERENCES users (id),
        FOREIGN KEY (team_id) REFERENCES teams (id)
    );

    CREATE TABLE IF NOT EXISTS scrims (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        requesting_team_id INTEGER NOT NULL,
        invited_team_id INTEGER NOT NULL,
        date TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK ( status IN ('pending', 'accepted', 'declined') ),
        FOREIGN KEY (requesting_team_id) REFERENCES teams (id),
        FOREIGN KEY (invited_team_id) REFERENCES teams (id)
    );

    CREATE TABLE IF NOT EXISTS team_invites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        team_id INTEGER NOT NULL,
        game_account_id INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK ( status IN ('pending', 'accepted', 'declined') ),
        FOREIGN KEY (team_id) REFERENCES teams (id),
        FOREIGN KEY (game_account_id) REFERENCES game_accounts (id)
    );

    CREATE TABLE IF NOT EXISTS unavailability (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        starts_at TEXT NOT NULL,
        ends_at TEXT NOT NULL,
        CHECK ( ends_at > starts_at ),
        FOREIGN KEY (user_id) REFERENCES users (id)
    );

`);

if (createMode) {
    db.exec("INSERT INTO users (email, username, password) VALUES ('tobias@mail.dk', 'Tobias', '$2b$12$59KyM/JHkaNNDR1Jt63MtuHXDQquZhx1SZVayaRGb5vK9vW4tQdWq');");      // hunter12
    db.exec("INSERT INTO users (email, username, password) VALUES ('sven@mail.dk', 'Sventheman', '$2b$12$D3vNxbYPfdLdtmUU/46un.n2V/epRLjXL.0A2EmK3KXStGsLLtUJC');");   // sven123
    db.exec("INSERT INTO users (email, username, password) VALUES ('fie@mail.dk', 'Fiethegirl', '$2b$12$e5Dq8TKsQzZn.DizCNuqiOAgcRlsAOx0Xg1Bq0Dv4046bCLg9zfYu');");    // fie123
    db.exec("INSERT INTO users (email, username, password) VALUES ('bodild@mail.dk', 'bodildhansen', '$2b$12$QTEifSxf7CdE.DL8GTgL0OiL9lYC.h7mHR7Qndr1F4IuX1APLsvEa');"); // bodild123

    db.exec("INSERT INTO teams (name, captain_id) VALUES ('TryHard', 1);");
    db.exec("INSERT INTO teams (name, captain_id) VALUES ('Donkey Hoof', 2);");

    db.exec(`INSERT INTO game_accounts (user_id, team_id, ign, rank, rating, position, is_main, looking_for_duo) VALUES
        (1, 1, 'TobiJungle', 'master', 2100, 'jungle', 1, 0),
        (1, NULL, 'TobiSmurf', 'gold', NULL, 'adc', 0, 1),
        (2, 2, 'SvenMid', 'diamond', NULL, 'mid', 1, 0),
        (3, 1, 'FieSupport', 'platinum', NULL, 'support', 1, 0),
        (4, NULL, 'BodildSolo', 'unranked', NULL, 'solo', 1, 0),
        (2, NULL, 'SvenSupport', 'gold', NULL, 'support', 0, 1),
        (3, NULL, 'FieGoldie', 'gold', NULL, 'mid', 0, 0);`);

    db.exec(`INSERT INTO scrims (requesting_team_id, invited_team_id, date, status) VALUES
        (1, 2, '2027-02-20T19:00', 'pending'),
        (2, 1, '2027-02-22T20:30', 'accepted');`);

    db.exec("INSERT INTO team_invites (team_id, game_account_id, status) VALUES (1, 5, 'pending');");

    db.exec(`INSERT INTO unavailability (user_id, starts_at, ends_at) VALUES
    (3, '2027-02-20T17:00', '2027-02-20T23:00'),
    (1, '2027-02-24T18:00', '2027-02-24T21:00');`);
};