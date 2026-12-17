<script>
    import { user } from "../stores/userStores.js";
    import { navigate } from "svelte-routing";

    let { children } = $props();

    $effect(() => {
        if ($user === null) {
            navigate("/login");
        }
    });
</script>

{#if $user}
    {@render children()}
{/if}