<script>
    import { onMount } from "svelte";
    import toast from "svelte-hot-french-toast";
    import { user } from "../../stores/userStores.js";
    import { fetchGet, fetchPost, fetchDelete } from "../../util/fetch.js";
    import TeamCalendar from "../../components/TeamCalendar.svelte";
    import { socket } from "../../util/socket.js";

    let { id } = $props();

    let team = $state(null);
    let scrims = $state([]);
    let inviteIgn = $state("");

    let isCaptain = $derived(team !== null && $user?.id === team.captain_id);
    let isMember = $derived(isCaptain || (team !== null && team.players.some((player) => player.username === $user?.username)));

    async function loadTeam() {
        const result = await fetchGet(`/api/teams/${id}`);
        
        if (result.error) {
            return toast.error(result.error);
        }
        team = result.data;
    }

    async function loadScrims() {
        const result = await fetchGet(`/api/teams/${id}/scrims`);
        if (result.error) {
            return toast.error(result.error);
        }
        scrims = result.data;
    }

    async function invitePlayer() {
        if (!inviteIgn) {
            return toast.error("IGN is required");
        }

        const result = await fetchPost(`/api/teams/${id}/invites`, { ign: inviteIgn });
        if (result.error) {
            return toast.error(result.error);
        }

        toast.success(`Invited ${inviteIgn}`);
        inviteIgn = "";
    }

    async function removePlayer(player) {
        const result = await fetchDelete(`/api/teams/${id}/players/${player.id}`);
        if (result.error) {
            return toast.error(result.error);
        }

        toast.success(`${player.ign} left ${team.name}`);
        await loadTeam();
    }

    function opponent(scrim) {
        if (scrim.requesting_team_id === team.id) {
            return scrim.invited_team_name;
        }
        return scrim.requesting_team_name;
    }

    onMount(() => {
        loadTeam();
        loadScrims();

        socket.on("server-sent-scrim-scheduled", loadScrims);
        socket.on("server-sent-scrim-answered", loadScrims);
        socket.on("server-sent-scrim-cancelled", loadScrims);

        return () => {
            socket.off("server-sent-scrim-scheduled", loadScrims);
            socket.off("server-sent-scrim-answered", loadScrims);
            socket.off("server-sent-scrim-cancelled", loadScrims);
        };
    });
</script>

{#if team}
    <h1>{team.name}</h1>
    <p>Captain: {team.captain_name}</p>

    <h2>Players</h2>
    {#if team.players.length === 0}
        <p>No players yet.</p>
    {:else}
        <table>
            <thead>
                <tr><th>IGN</th><th>Position</th><th>Rank</th><th>Player</th><th></th></tr>
            </thead>
            <tbody>
                {#each team.players as player (player.id)}
                    <tr>
                        <td>{player.ign}</td>
                        <td>{player.position}</td>
                        <td>{player.rank === "master" ? `master (${player.rating})` : player.rank}</td>
                        <td>{player.username}</td>
                        <td>
                            {#if isCaptain}
                                <button class="danger" onclick={() => removePlayer(player)}>Remove</button>
                            {:else if $user?.username === player.username}
                                <button class="danger" onclick={() => removePlayer(player)}>Leave</button>
                            {/if}
                        </td>
                    </tr>
                {/each}
            </tbody>
        </table>
    {/if}

    {#if isCaptain}
        <h3>Invite a player</h3>
        <input placeholder="IGN" bind:value={inviteIgn}>
        <button onclick={invitePlayer}>Invite</button>
    {/if}

    {#if isMember}
        <h2>Calendar</h2>
        <TeamCalendar teamId={id} />
    {/if}

    <h2>Scrims</h2>
    {#if scrims.length === 0}
        <p>No scrims yet.</p>
    {:else}
        <table>
            <thead>
                <tr><th>Date</th><th>Opponent</th><th>Status</th></tr>
            </thead>
            <tbody>
                {#each scrims as scrim (scrim.id)}
                    <tr>
                        <td>{new Date(scrim.date).toLocaleString("da-DK")}</td>
                        <td>{opponent(scrim)}</td>
                        <td>{scrim.status}</td>
                    </tr>
                {/each}
            </tbody>
        </table>
    {/if}
{:else}
    <p>Loading team...</p>
{/if}