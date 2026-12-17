<script>
    let { title, children } = $props();
</script>

<div class="auth-box">
    <h2>{title}</h2>
    {@render children()}
</div>

<style>
    .auth-box {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        width: 320px;
        margin: 2rem auto;
        padding: 2rem;
        border-radius: 12px;
        background: var(--surface);
        border: 1px solid var(--border);
    }

    .auth-box h2 {
        margin: 0 0 0.5rem;
    }

    .auth-box :global(input),
    .auth-box :global(button) {
        margin: 0;
    }
</style>