<script>
    import { onMount } from "svelte";
    import toast from "svelte-hot-french-toast";
    import { user } from "../../stores/userStores.js";
    import { fetchGet, fetchPost, fetchPatch, fetchDelete } from "../../util/fetch.js";
    import { socket } from "../../util/socket.js";

    const positions = ["solo", "jungle", "mid", "adc", "support"];
    const ranks = ["unranked", "bronze", "silver", "gold", "platinum", "diamond", "master"];

    let accounts = $state([]);

    let periods = $state([]);
    let startsAt = $state("");
    let endsAt = $state("");

    let invites = $state([]);

    let ign = $state("");
    let rank = $state("unranked");
    let rating = $state("");
    let position = $state("mid");
    let isMain = $state(false);

    async function loadAccounts() {
        const result = await fetchGet("/api/game-accounts");
        if (result.error) {
            return toast.error(result.error);
        }
        accounts = result.data;
    }

    function formatRank(account) {
        if (account.rank === "master") {
            return `master (${account.rating})`;
        }
        return account.rank;
    }

    async function createAccount() {
        if (!ign) {
            return toast.error("IGN is required");
        }

        const result = await fetchPost("/api/game-accounts", {
            ign,
            position,
            isMain,
            rank,
            rating: rank === "master" ? rating : undefined
        });

        if (result.error) {
            return toast.error(result.error);
        }

        toast.success(`Added ${ign}`);
        ign = "";
        rank = "unranked";
        rating = "";
        isMain = false;
        await loadAccounts();
    }

    async function loadInvites() {
        const result = await fetchGet("/api/invites");
        if (result.error) {
            return toast.error(result.error);
        }
        invites = result.data;
    }

    async function answerInvite(invite, status) {
        const result = await fetchPatch(`/api/invites/${invite.id}`, { status });
        if (result.error) {
            return toast.error(result.error);
        }

        toast.success(status === "accepted" ? `${invite.ign} joined ${invite.team_name}` : "Invite declined");
        await loadInvites();
        await loadAccounts();
    }

    async function toggleDuo(account) {
        const result = await fetchPatch(`/api/game-accounts/${account.id}`, { lookingForDuo: !account.looking_for_duo });
        if (result.error) {
            return toast.error(result.error);
        }

        toast.success(result.data.looking_for_duo ? `${account.ign} is looking for a duo` : `${account.ign} stopped looking for a duo`);
        await loadAccounts();
    }

    async function setMain(account) {
        const result = await fetchPatch(`/api/game-accounts/${account.id}`, { isMain: true });
        if (result.error) {
            return toast.error(result.error);
        }

        await loadAccounts();
    }

    async function deleteAccount(account) {
        const result = await fetchDelete(`/api/game-accounts/${account.id}`);
        if (result.error) {
            return toast.error(result.error);
        }

        toast.success(`Deleted ${account.ign}`);
        await loadAccounts();
    }

    async function loadUnavailability() {
        const result = await fetchGet("/api/unavailability");
        if (result.error) {
            return toast.error(result.error);
        }
        periods = result.data;
    }

    async function addUnavailability() {
        if (!startsAt || !endsAt) {
            return toast.error("Choose when you are unavailable from and to");
        }

        const result = await fetchPost("/api/unavailability", { startsAt, endsAt });
        if (result.error) {
            return toast.error(result.error);
        }

        toast.success("Unavailability added");
        startsAt = "";
        endsAt = "";
        await loadUnavailability();
    }

    async function deleteUnavailability(period) {
        const result = await fetchDelete(`/api/unavailability/${period.id}`);
        if (result.error) {
            return toast.error(result.error);
        }

        toast.success("Unavailability removed");
        await loadUnavailability();
    }

    function formatPeriod(period) {
        const start = new Date(period.starts_at);
        const end = new Date(period.ends_at);
        const time = { hour: "2-digit", minute: "2-digit" };

        const startText = `${start.toLocaleDateString("da-DK")} ${start.toLocaleTimeString("da-DK", time)}`;

        if (start.toDateString() === end.toDateString()) {
            return `${startText} til ${end.toLocaleTimeString("da-DK", time)}`;
        }
        return `${startText} til ${end.toLocaleDateString("da-DK")} ${end.toLocaleTimeString("da-DK", time)}`;
    }

    onMount(() => {
        loadAccounts();
        loadInvites();
        loadUnavailability();

        socket.on("server-sent-team-invite", loadInvites);

        return () => {
            socket.off("server-sent-team-invite", loadInvites)
        }
    });
</script>

<h1>Profile</h1>
<p>Username: {$user?.username}</p>

<h2>Game accounts</h2>

{#if invites.length > 0}
    <h3>Team invites</h3>
    {#each invites as invite (invite.id)}
        <p>
            {invite.team_name} invited {invite.ign}
            <button onclick={() => answerInvite(invite, "accepted")}>Accept</button>
            <button class="danger" onclick={() => answerInvite(invite, "declined")}>Decline</button>
        </p>
    {/each}
{/if}

{#if accounts.length === 0}
    <p>You have no game accounts yet.</p>
{:else}
    <table>
        <thead>
            <tr><th>IGN</th><th>Rank</th><th>Position</th><th>Team</th><th>Main</th><th>Duo</th><th></th></tr>      
        </thead>
        <tbody>
            {#each accounts as account (account.id)}
                <tr>
                    <td>{account.ign}</td>
                    <td>{formatRank(account)}</td>
                    <td>{account.position}</td>
                    <td>{account.team_name ?? "No team"}</td>
                    <td>
                        {#if account.is_main}
                            ⭐
                        {:else}
                            <button onclick={() => setMain(account)}>Make main</button>
                        {/if}
                    </td>
                    <td>
                        <label>
                            <input type="checkbox" checked={account.looking_for_duo} onchange={() => toggleDuo(account)}>
                            Looking
                        </label>
                    </td>
                    <td><button class="danger" onclick={() => deleteAccount(account)}>Delete</button></td>
                </tr>
            {/each}
        </tbody>
    </table>
{/if}

<h3>Add game account</h3>
<input placeholder="IGN" bind:value={ign}>
<select bind:value={rank}>
    {#each ranks as r}
        <option value={r}>{r}</option>
    {/each}
</select>

{#if rank === "master"}
    <input type="number" min="0" placeholder="Rating" bind:value={rating}>
{/if}
<select bind:value={position}>
    {#each positions as p}
        <option value={p}>{p}</option>
    {/each}
</select>
<label><input type="checkbox" bind:checked={isMain}> Main account</label>
<button onclick={createAccount}>Add</button>

<h2>My unavailability</h2>
<p>Let your teams know when you can't play.</p>

{#if periods.length === 0}
    <p>You have not added any unavailability.</p>
{:else}
    <table>
        <thead>
            <tr><th>Period</th><th></th></tr>
        </thead>
        <tbody>
            {#each periods as period (period.id)}
                <tr>
                    <td>{formatPeriod(period)}</td>
                    <td><button class="danger" onclick={() => deleteUnavailability(period)}>Delete</button></td>
                </tr>
            {/each}
        </tbody>
    </table>
{/if}

<label>From <input type="datetime-local" bind:value={startsAt}></label>
<label>To <input type="datetime-local" bind:value={endsAt}></label>
<button onclick={addUnavailability}>Add</button>