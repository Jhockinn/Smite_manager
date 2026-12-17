<script>
    import { Router, Route, Link } from "svelte-routing";
    import { onMount } from "svelte";
    import toast, { Toaster } from "svelte-hot-french-toast";
    import { user } from "./stores/userStores.js";
    import { fetchGet } from "./util/fetch.js";
    import { logout } from "./util/auth.js";
    import { socket } from "./util/socket.js";
    import PrivateRoute from "./components/PrivateRoute.svelte";
    import Auth from "./pages/Auth/Auth.svelte";
    import Profile from "./pages/Profile/Profile.svelte";
    import Teams from "./pages/Teams/Teams.svelte";
    import Team from "./pages/Team/Team.svelte";
    import Scrims from "./pages/Scrims/Scrims.svelte";
    import Home from "./pages/Home/Home.svelte";

    user.subscribe((currentUser) => {
        if (currentUser) {
            socket.connect();
        } else {
            socket.disconnect();
        }
    });

    socket.on("server-sent-scrim-requested", (scrim) => {
        toast(`${scrim.requesting_team_name} wants to scrim ${scrim.invited_team_name}`);
    });

    socket.on("server-sent-scrim-answered", (scrim) => {
        toast(`${scrim.invited_team_name} ${scrim.status} your scrim`);
    });

    socket.on("server-sent-scrim-cancelled", (scrim) => {
        toast(`Scrim ${scrim.requesting_team_name} vs ${scrim.invited_team_name} was cancelled`);
    });

    socket.on("server-sent-team-invite", (invite) => {
        toast(`${invite.team_name} invited ${invite.ign}`);
    });

    socket.on("server-sent-scrim-scheduled", (scrim) => {
        toast(`New scrim: ${scrim.requesting_team_name} vs ${scrim.invited_team_name}`);
    });

    onMount(async () => {
        const result = await fetchGet("/api/auth/me");
        if (result.data) {
            user.set(result.data);
        } else {
            user.set(null);
        }
    });

    const url = "";
</script>

<Toaster />

<h1>Smite Manager</h1>
<Router {url}>

    <nav>
        <Link to="/">Home</Link>
        <Link to="/teams">Teams</Link>
        {#if $user}
            <Link to="/scrims">Scrims</Link>
            <Link to="/profile">Profile</Link>
        {/if}

        <div class="nav-right">
            {#if $user}
                <p>Welcome {$user.username}</p>
                <button onclick={logout}>Log out</button>
            {:else}
                <Link to="/login">Login</Link>
            {/if}
        </div>
    </nav>

    <div>
        <Route path="/"><Home /></Route>
        <Route path="/teams"><Teams /></Route>
        <Route path="/teams/:id" let:params>
            <Team id={params.id} />
        </Route>
        <Route path="/scrims">
            <PrivateRoute>
                <Scrims />
            </PrivateRoute>
        </Route>
        <Route path="/profile">
            <PrivateRoute>
                <Profile />
            </PrivateRoute>
        </Route>
        <Route path="/login"><Auth /></Route>
        <Route path="/register"><Auth showRegister /></Route>
    </div>
</Router>