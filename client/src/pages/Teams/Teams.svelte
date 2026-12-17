<script>
    import { onMount } from "svelte";
    import toast from "svelte-hot-french-toast";
    import { Link, navigate } from "svelte-routing";
    import { user } from "../../stores/userStores.js";
    import { fetchGet, fetchPost } from "../../util/fetch.js";

    const positions = ["solo", "jungle", "mid", "adc", "support"];

    let missing = $state("");

    let teams = $state([]);
    let newTeamName = $state("");

    async function loadTeams() {
        const endpoint = missing ? `/api/teams?missing=${missing}` : "/api/teams"

        const result = await fetchGet(endpoint);
        if (result.error) {
            return toast.error(result.error);
        }
        teams = result.data;
    }

    async function createTeam() {
        if (!newTeamName) {
            return toast.error("Team name is required");
        }

        const result = await fetchPost("/api/teams", { name: newTeamName });
        if (result.error) {
            return toast.error(result.error);
        }

        toast.success(`Created ${result.data.name}`);
        navigate(`/teams/${result.data.id}`);
    }

    onMount(loadTeams);
</script>

<h1>Teams</h1>

<label>
    Missing position:
    <select bind:value={missing} onchange={loadTeams}>
        <option value="">Show all teams</option>
        {#each positions as position}
            <option value={position}>{position}</option>
        {/each}
    </select>
</label>

{#if teams.length === 0}
    {#if missing}
        <p>No teams are missing a {missing} right now.</p>
    {:else}
        <p>There are no teams yet.</p>
    {/if}
{:else}
    <table>
        <thead>
            <tr><th>Team</th><th>Captain</th><th>Players</th></tr>
        </thead>
        <tbody>
            {#each teams as team (team.id)}
                <tr>
                    <td><Link to={`/teams/${team.id}`}>{team.name}</Link></td>
                    <td>{team.captain_name}</td>
                    <td>{team.player_count} / 5</td>
                </tr>
            {/each}
        </tbody>
    </table>
{/if}

{#if $user}
    <h3>Create a team</h3>
    <input placeholder="Team name" bind:value={newTeamName}>
    <button onclick={createTeam}>Create</button>
{/if}