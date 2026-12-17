<script>
    import Login from "../Login/Login.svelte";
    import Register from "../Register/Register.svelte";

    let { showRegister = false } = $props();

    // svelte-ignore state_referenced_locally
    let flipped = $state(showRegister);
</script>

<div class="scene">
    <div class="card" class:flipped>
        <div class="face front" inert={flipped}>
            <Login onflip={() => flipped = true} />
        </div>
        <div class="face back" inert={!flipped}>
            <Register onflip={() => flipped = false} />
        </div>
    </div>
</div>

<style>
    /* perspective giver dybde, så drejningen ser ud til at ske i 3D */
    .scene {
        perspective: 1200px;
    }

    /* Begge sider ligger oven på hinanden i samme celle i et grid */
    .card {
        display: grid;
        transition: transform 0.6s ease;
        transform-style: preserve-3d;
    }

    .card.flipped {
        transform: rotateY(180deg);
    }

    .face {
        grid-area: 1 / 1;
        backface-visibility: hidden;
    }

    /* Bagsiden er drejet fra start, så den vender rigtigt, når kortet er vendt */
    .back {
        transform: rotateY(180deg);
    }
</style>