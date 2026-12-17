<script>
    import { onMount } from "svelte";
    import toast from "svelte-hot-french-toast";
    import { Link } from "svelte-routing";
    import { user } from "../../stores/userStores.js";
    import { fetchGet, fetchPost, fetchPatch, fetchDelete } from "../../util/fetch.js";
    import { socket } from "../../util/socket.js";

    let teams = $state([]);
    let scrims = $state([]);

    let requestingTeamId = $state("");
    let invitedTeamId = $state("");
    let date = $state("");

    // Holdene hvor du er kaptajn. Kun dem kan du sende invitationer fra
    let myTeams = $derived(teams.filter((team) => team.captain_id === $user.id));

    // Invitationer til dine hold, som venter på dit svar
    let incoming = $derived(scrims.filter((scrim) => scrim.status === "pending" && scrim.invited_captain_id === $user.id));

    // Invitationer dine hold har sendt, som venter på det andet holds svar
    let outgoing = $derived(scrims.filter((scrim) => scrim.status === "pending" && scrim.requesting_captain_id === $user.id));

    // Aftalte scrims, hvor et af dine hold er med
    let upcoming = $derived(scrims.filter((scrim) =>
        scrim.status === "accepted" &&
        (scrim.requesting_captain_id === $user.id || scrim.invited_captain_id === $user.id)
    ));

    async function loadTeams() {
        const result = await fetchGet("/api/teams");
        if (result.error) {
            return toast.error(result.error);
        }
        teams = result.data;
    }

    async function loadScrims() {
        const result = await fetchGet("/api/scrims");
        if (result.error) {
            return toast.error(result.error);
        }
        scrims = result.data;
    }

    async function requestScrim() {
        if (!requestingTeamId || !invitedTeamId || !date) {
            return toast.error("Choose your team, an opponent and a date");
        }

        const result = await fetchPost("/api/scrims", { requestingTeamId, invitedTeamId, date });
        if (result.error) {
            return toast.error(result.error);
        }

        toast.success(`Scrim request sent to ${result.data.invited_team_name}`);
        invitedTeamId = "";
        date = "";
        await loadScrims();
    }

    async function answerScrim(scrim, status) {
        const result = await fetchPatch(`/api/scrims/${scrim.id}`, { status });
        if (result.error) {
            return toast.error(result.error);
        }

        toast.success(status === "accepted" ? `Scrim against ${scrim.requesting_team_name} accepted` : "Scrim declined");
        await loadScrims();
    }

    async function cancelScrim(scrim) {
        const result = await fetchDelete(`/api/scrims/${scrim.id}`);
        if (result.error) {
            return toast.error(result.error);
        }

        toast.success("Scrim cancelled");
        await loadScrims();
    }

    function myConflicts(scrim) {
        if (scrim.requesting_captain_id === $user.id) {
            return scrim.requesting_conflicts;
        }
        return scrim.invited_conflicts;
    }

    function formatDate(scrimDate) {
        return new Date(scrimDate).toLocaleString("da-DK");
    }

    onMount(() => {
        loadTeams();
        loadScrims();

        socket.on("server-sent-scrim-requested", loadScrims);
        socket.on("server-sent-scrim-answered", loadScrims);
        socket.on("server-sent-scrim-cancelled", loadScrims);
        socket.on("server-sent-scrim-scheduled", loadScrims);

        return () => {
            socket.off("server-sent-scrim-requested", loadScrims);
            socket.off("server-sent-scrim-answered", loadScrims);
            socket.off("server-sent-scrim-cancelled", loadScrims);
            socket.off("server-sent-scrim-scheduled", loadScrims);
        };
    });
</script>

<h1>Scrims</h1>

{#if myTeams.length === 0}
    <p>You need to be captain of a team to manage scrims. <Link to="/teams">Create a team</Link></p>
{:else}
    <h2>Request a scrim</h2>
    <select bind:value={requestingTeamId}>
        <option value="">Your team</option>
        {#each myTeams as team (team.id)}
            <option value={team.id}>{team.name}</option>
        {/each}
    </select>

    <select bind:value={invitedTeamId}>
        <option value="">Opponent</option>
        {#each teams as team (team.id)}
            {#if team.id !== Number(requestingTeamId)}
                <option value={team.id}>{team.name}</option>
            {/if}
        {/each}
    </select>

    <input type="datetime-local" bind:value={date}>
    <button onclick={requestScrim}>Send request</button>

    <h2>Requests to your teams</h2>
    
    {#if incoming.length === 0}
        <p>No requests.</p>
    {:else}
        {#each incoming as scrim (scrim.id)}
            <p>
                {scrim.requesting_team_name} wants to play {scrim.invited_team_name} on {formatDate(scrim.date)}
                {#if myConflicts(scrim).length > 0}
                    <span class="warning">Away: {myConflicts(scrim).join(", ")}</span>
                {/if}
                <button onclick={() => answerScrim(scrim, "accepted")}>Accept</button>
                <button class="danger" onclick={() => answerScrim(scrim, "declined")}>Decline</button>
            </p>
        {/each}
    {/if}

    <h2>Sent requests</h2>
    {#if outgoing.length === 0}
        <p>No sent requests.</p>
    {:else}
        {#each outgoing as scrim (scrim.id)}
            <p>
                {scrim.requesting_team_name} vs {scrim.invited_team_name} on {formatDate(scrim.date)}, waiting for answer
                {#if myConflicts(scrim).length > 0}
                    <span class="warning">Away: {myConflicts(scrim).join(", ")}</span>
                {/if}
                <button class="danger" onclick={() => cancelScrim(scrim)}>Cancel</button>
            </p>
        {/each}
    {/if}

    <h2>Upcoming scrims</h2>
    {#if upcoming.length === 0}
        <p>No upcoming scrims.</p>
    {:else}
        <table>
            <thead>
                <tr><th>Date</th><th>Teams</th><th></th></tr>
            </thead>
            <tbody>
                {#each upcoming as scrim (scrim.id)}
                    <tr>
                        <td>{formatDate(scrim.date)}</td>
                        <td>
                            {scrim.requesting_team_name} vs {scrim.invited_team_name}
                            {#if myConflicts(scrim).length > 0}
                                <span class="warning">Away: {myConflicts(scrim).join(", ")}</span>
                            {/if}
                        </td>
                        <td><button class="danger" onclick={() => cancelScrim(scrim)}>Cancel</button></td>
                    </tr>
                {/each}
            </tbody>
        </table>
    {/if}
{/if}