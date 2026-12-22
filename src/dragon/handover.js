// Passes the clicked koi from the pond page to the About page, where it turns into the dragon.
let koi = null;
export const giveKoi = (k) => { koi = k; };
export const peekKoi = () => koi;
export const dropKoi = () => { koi = null; };
