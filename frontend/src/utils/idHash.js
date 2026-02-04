import Hashids from 'hashids';

// Salt: A unique string to randomize the hasing. 
// Should be kept secret in backend, but for frontend visual obfuscation, it's fine.
const hashids = new Hashids('GiaHoangMaidService2025', 5, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890');

export const encodeId = (id) => {
    if (!id) return '';
    return hashids.encode(id);
};

export const decodeId = (hash) => {
    if (!hash) return null;
    const decoded = hashids.decode(hash);
    return decoded.length > 0 ? decoded[0] : null;
};
