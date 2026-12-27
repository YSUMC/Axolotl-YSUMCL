import { ref } from 'vue'

/** A modal claiming native file drops suppresses the generic pack import handler. */
export const resourceBrowserOwnsDrop = ref(false)
