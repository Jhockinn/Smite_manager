import io from "socket.io-client";
import { get } from "svelte/store";
import { BASE_URL } from "../stores/environmentVariables.js";

export const socket = io(get(BASE_URL), {
    withCredentials: true,
    autoConnect: false
});