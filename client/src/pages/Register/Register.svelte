<script>
    import { fetchPost } from "../../util/fetch.js";
    import toast from "svelte-hot-french-toast";
    import AuthBox from "../../components/AuthBox.svelte";

    let { onflip } = $props();

    let email = $state('');
    let username = $state('');
    let password = $state('');


    async function register() {

        if (!email || !username || !password) {
            return toast.error("Please fill out all fields");
        }

        const registerResult = await fetchPost('/api/auth/register', {
            email,
            username,
            password
        });

        if (registerResult.error) {
            return toast.error(registerResult.error);
        }

        toast.success("Account created! Check your email");

        email = "";
        username = "";
        password = "";

        onflip();
    }


</script>

<AuthBox title="Register">
    <input placeholder="Email" type="email" bind:value={email}>
    <input placeholder="Username" bind:value={username}>
    <input type="password" placeholder="Password" bind:value={password}>
    <button onclick={register}>Register</button>
    <p class="switch">Already have an account? <button class="link" onclick={onflip}>Login</button></p>
</AuthBox>
