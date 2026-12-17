<script>
    import { onMount } from "svelte";
    import toast from "svelte-hot-french-toast";
    import { fetchGet } from "../util/fetch.js";
    import { socket } from "../util/socket.js";

    let { teamId } = $props();

    const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

    const today = new Date();
    let year = $state(today.getFullYear());
    let monthIndex = $state(today.getMonth());

    let scrims = $state([]);
    let unavailability = $state([]);

    function twoDigits(number) {
        return String(number).padStart(2, "0");
    }

    function dateText(date) {
        return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
    }

    let monthText = $derived(`${year}-${twoDigits(monthIndex + 1)}`);
    let monthTitle = $derived(new Date(year, monthIndex, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" }));

    let cells = $derived.by(() => {
        const firstDay = new Date(year, monthIndex, 1);
        const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

        const emptyBefore = (firstDay.getDay() + 6) % 7;

        const result = [];
        for (let i = 0; i < emptyBefore; i++) {
            result.push(null);
        }
        for (let day = 1; day <= daysInMonth; day++) {
            const start = new Date(year, monthIndex, day);
            const end = new Date(year, monthIndex, day + 1);
            result.push({
                day,
                start: `${dateText(start)}T00:00`,
                end: `${dateText(end)}T00:00`,
                isToday: dateText(start) === dateText(today)
            });
        }
        return result;
    });

    function scrimsOnDay(cell) {
        return scrims.filter((scrim) => scrim.date >= cell.start && scrim.date < cell.end);
    }

    function unavailableOnDay(cell) {
        return unavailability.filter((period) => period.starts_at < cell.end && cell.start < period.ends_at);
    }

    function time(text) {
        return text.slice(11, 16);
    }

    function awayTime(period, cell) {
        const startsToday = period.starts_at >= cell.start;
        const endsToday = period.ends_at <= cell.end;

        if (startsToday && endsToday) {
            return `${time(period.starts_at)} to ${time(period.ends_at)}`;
        }
        if (startsToday) {
            return `from ${time(period.starts_at)}`;
        }
        if (endsToday) {
            return `until ${time(period.ends_at)}`;
        }
        return "all day";
    }

    function opponent(scrim) {
        return scrim.requesting_team_id === Number(teamId) ? scrim.invited_team_name : scrim.requesting_team_name;
    }

    async function loadCalendar() {
        const result = await fetchGet(`/api/teams/${teamId}/calendar?month=${monthText}`);
        if (result.error) {
            return toast.error(result.error);
        }
        scrims = result.data.scrims;
        unavailability = result.data.unavailability;
    }

    function changeMonth(step) {
        const date = new Date(year, monthIndex + step, 1);
        year = date.getFullYear();
        monthIndex = date.getMonth();
    }

    $effect(() => {
        monthText;
        loadCalendar();
    });
    
    
    onMount(() => {
        socket.on("server-sent-scrim-scheduled", loadCalendar);
        socket.on("server-sent-scrim-answered", loadCalendar);
        socket.on("server-sent-scrim-cancelled", loadCalendar);

        return () => {
            socket.off("server-sent-scrim-scheduled", loadCalendar);
            socket.off("server-sent-scrim-answered", loadCalendar);
            socket.off("server-sent-scrim-cancelled", loadCalendar);
        };
    });
</script>

<div class="calendar-header">
    <button class="secondary" onclick={() => changeMonth(-1)}>Previous</button>
    <h3>{monthTitle}</h3>
    <button class="secondary" onclick={() => changeMonth(1)}>Next</button>
</div>

<div class="calendar">
    {#each weekdays as weekday}
        <div class="weekday">{weekday}</div>
    {/each}

    {#each cells as cell}
        {#if cell === null}
            <div class="day empty"></div>
        {:else}
            <div class="day" class:today={cell.isToday}>
                <span class="day-number">{cell.day}</span>

                {#each scrimsOnDay(cell) as scrim (scrim.id)}
                    <div
                        class="event scrim"
                        class:pending={scrim.status === "pending"}
                        class:conflict={scrim.conflicts.length > 0}
                        title={`${time(scrim.date)} vs ${opponent(scrim)} (${scrim.status})`}
                    >
                        <span>{time(scrim.date)} vs {opponent(scrim)}</span>
                        {#if scrim.conflicts.length > 0}
                            <span class="conflict-text">Away: {scrim.conflicts.join(", ")}</span>
                        {/if}
                    </div>
                {/each}

                {#each unavailableOnDay(cell) as period (period.id)}
                    <div class="event away">
                        <strong>{period.username}</strong>
                        <span>{awayTime(period, cell)}</span>
                    </div>
                {/each}
            </div>
        {/if}
    {/each}
</div>

<div class="legend">
    <span class="event scrim">Accepted scrim</span>
    <span class="event scrim pending">Pending scrim</span>
    <span class="event away">Player away</span>
    <span class="event scrim conflict">Player away during scrim</span>
</div>

<style>
    .calendar-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 0.75rem;
    }

    .calendar-header h3 {
        margin: 0;
        text-transform: capitalize;
    }

    /* 7 kolonner, én for hver ugedag */
    .calendar {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 4px;
    }

    .weekday {
        padding: 0.25rem;
        font-size: 0.8rem;
        font-weight: 600;
        text-align: center;
        color: var(--text-muted);
    }

    .day {
        min-height: 90px;
        padding: 0.35rem;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 6px;
        overflow: hidden;
    }

    .day.empty {
        background: transparent;
        border: none;
    }

    .day.today {
        border-color: var(--accent);
    }

    .day-number {
        display: block;
        font-size: 0.8rem;
        color: var(--text-muted);
        margin-bottom: 0.25rem;
    }

    .event {
        display: block;
        font-size: 0.75rem;
        padding: 0.1rem 0.35rem;
        margin-bottom: 0.2rem;
        border-radius: 4px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .scrim {
        color: var(--accent-text);
        background: var(--accent);
    }

    .scrim.pending {
        color: var(--accent);
        background: transparent;
        border: 1px dashed var(--accent);
    }

    .scrim span {
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    /* Rød kant når en spiller er væk under scrimmen */
    .scrim.conflict {
        outline: 2px solid var(--danger);
        outline-offset: -2px;
    }

    .conflict-text {
        font-weight: 600;
    }

    .away {
        color: var(--text);
        background: var(--surface-hover);
        border-left: 3px solid var(--danger);
    }

    /* Navn på første linje og tidspunkt på anden */
    .away strong,
    .away span {
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .away strong {
        font-weight: 600;
    }

    .away span {
        color: var(--text-muted);
    }

    .legend {
        display: flex;
        gap: 0.75rem;
        margin-top: 0.75rem;
    }

    .legend .event {
        display: inline-block;
        margin: 0;
    }
</style>