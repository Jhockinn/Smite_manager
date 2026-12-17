import { navigate } from "svelte-routing";
import toast from "svelte-hot-french-toast";
import { user } from "../stores/userStores.js";
import { fetchPost } from "./fetch.js";

export async function logout() {
    const logoutResult = await fetchPost("/api/auth/logout");

    if (logoutResult.error) {
        return toast.error(logoutResult.error);
    }

    user.set(null);
    toast.success(logoutResult.data);
    navigate("/");
}