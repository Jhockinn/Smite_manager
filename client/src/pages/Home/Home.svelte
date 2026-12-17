<script>
    import { onMount } from "svelte";
    import toast from "svelte-hot-french-toast";
    import { Link } from "svelte-routing";
    import { user } from "../../stores/userStores.js";
    import { fetchGet } from "../../util/fetch.js";
    import { socket } from "../../util/socket.js";

    let teams = $state([]);
    let nextScrim = $state(null);
    let loaded = $state(false);

    let publicTeams = $state([]);
    let lookingForDuo = $state([]);

    async function loadHome() {
        const result = await fetchGet("/api/home");
        if (result.error) {
            return toast.error(result.error);
        }
        teams = result.data.teams;
        nextScrim = result.data.nextScrim;
        loaded = true;
    }

    async function loadPublic() {
        const teamsResult = await fetchGet("/api/teams");
        const duoResult = await fetchGet("/api/duo/looking");

        if (teamsResult.error || duoResult.error) {
            return toast.error(teamsResult.error ?? duoResult.error);
        }

        publicTeams = teamsResult.data.slice(0, 5);
        lookingForDuo = duoResult.data.slice(0, 5);
    }

    function formatRank(account) {
        return account.rank === "master" ? `master (${account.rating})` : account.rank;
    }

    // Det andet hold i scrimmen
    function opponent(scrim) {
        return scrim.requesting_team_id === scrim.my_team_id ? scrim.invited_team_name : scrim.requesting_team_name;
    }

    function myTeamName(scrim) {
        return scrim.requesting_team_id === scrim.my_team_id ? scrim.requesting_team_name : scrim.invited_team_name;
    }

    function daysUntil(dateText) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const day = new Date(dateText);
        day.setHours(0, 0, 0, 0);

        const days = Math.round((day - today) / (1000 * 60 * 60 * 24));

        if (days === 0) {
            return "today";
        }
        if (days === 1) {
            return "tomorrow";
        }
        return `in ${days} days`;
    }

    function formatDate(dateText) {
        return new Date(dateText).toLocaleString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    $effect(() => {
        if ($user) {
            loadHome();
        } else if ($user === null) {
            loadPublic();
        }
    });

    onMount(() => {
        socket.on("server-sent-scrim-scheduled", loadHome);
        socket.on("server-sent-scrim-answered", loadHome);
        socket.on("server-sent-scrim-cancelled", loadHome);

        return () => {
            socket.off("server-sent-scrim-scheduled", loadHome);
            socket.off("server-sent-scrim-answered", loadHome);
            socket.off("server-sent-scrim-cancelled", loadHome);
        };
    });
</script>

{#if $user === null}
    <div class="cards">
        <div class="card">
            <h3>Teams</h3>
            {#if publicTeams.length === 0}
                <p>No teams yet.</p>
            {:else}
                {#each publicTeams as team (team.id)}
                    <div class="row">
                        <Link to={`/teams/${team.id}`}>{team.name}</Link>
                        <span class="muted">{team.player_count} / 5 players</span>
                    </div>
                {/each}
                <p class="more"><Link to="/teams">See all teams</Link></p>
            {/if}
        </div>

        <div class="card">
            <h3>Looking for duo</h3>
            {#if lookingForDuo.length === 0}
                <p>Nobody is looking for a duo right now.</p>
            {:else}
                {#each lookingForDuo as account (account.id)}
                    <div class="row">
                        <span class="ign">{account.ign}</span>
                        <span class="muted">{formatRank(account)}, {account.position}</span>
                    </div>
                {/each}
                <p class="more"><Link to="/login">Log in to find your duo</Link></p>
            {/if}
        </div>
    </div>
    <p><Link to="/login">Log in or create an account</Link> to get started.</p>
{:else if $user && loaded}
    <h1>Welcome back, {$user.username}</h1>

    <div class="cards">
        <div class="card">
            <h3>{teams.length === 1 ? "Your team" : "Your teams"}</h3>
            {#if teams.length === 0}
                <p>You are not on a team yet.</p>
                <Link to="/teams">Find a team</Link>
            {:else}
                {#each teams as team (team.id)}
                    <p class="team-name">
                        <Link to={`/teams/${team.id}`}>{team.name}</Link>
                        {#if team.captain_id === $user.id}
                            <span class="badge">Captain</span>
                        {/if}
                    </p>
                {/each}
            {/if}
        </div>

        <div class="card">
            <h3>Next scrim</h3>
            {#if nextScrim}
                <p class="countdown">{daysUntil(nextScrim.date)}</p>
                <p class="matchup">{myTeamName(nextScrim)} vs {opponent(nextScrim)}</p>
                <p class="muted">{formatDate(nextScrim.date)}</p>
                {#if nextScrim.conflicts.length > 0}
                    <span class="warning">Away: {nextScrim.conflicts.join(", ")}</span>
                {/if}
            {:else}
                <p>No upcoming scrims.</p>
                {#if teams.length > 0}
                    <Link to="/scrims">Request a scrim</Link>
                {/if}
            {/if}
        </div>
    </div>
{/if}

<style>
    /* To kort ved siden af hinanden, og under hinanden på smalle skærme */
    .cards {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 1rem;
    }

    .card {
        padding: 1.5rem;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 12px;
    }

    .card h3 {
        margin: 0 0 1rem;
        font-size: 0.8rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-muted);
    }

    .team-name {
        font-size: 1.4rem;
        font-weight: 600;
    }

    .badge {
        font-size: 0.75rem;
        font-weight: 600;
        color: var(--accent);
        border: 1px solid var(--accent);
        border-radius: var(--radius);
        padding: 0.1rem 0.4rem;
        margin-left: 0.5rem;
        vertical-align: middle;
    }

    .countdown {
        font-size: 2rem;
        font-weight: 700;
        color: var(--accent);
        margin: 0;
    }

    .matchup {
        font-size: 1.2rem;
        font-weight: 600;
        color: var(--text-heading);
        margin: 0.25rem 0;
    }

    .muted {
        color: var(--text-muted);
    }

    /* En linje i listerne: navn til venstre, detaljer til højre */
    .row {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.5rem 0;
        border-bottom: 1px solid var(--border);
    }

    .ign {
        font-weight: 600;
        color: var(--text-heading);
    }

    .more {
        margin: 1rem 0 0;
    }

    .card :global(.warning) {
        margin: 0;
    }
</style>