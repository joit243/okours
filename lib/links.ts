/** Lien vers la connexion qui ramène ensuite à `path`. */
export const loginThen = (path: string, signup = false) => `/connexion?suite=${encodeURIComponent(path)}${signup ? "&mode=inscription" : ""}`;
