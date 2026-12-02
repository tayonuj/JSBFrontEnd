export const authStorageKey = 'cropops_auth_user';
export const authServiceBaseUrl = (import.meta.env.VITE_AUTH_BASE_URL || 'https://services.gsentry.info').replace(/\/+$/, '');
export const requiredUserRole = 'super_admin';

export function normalizeUserRole(value) {
    return String(value ?? '').trim().toLowerCase().replaceAll(' ', '_');
}

export function hasRequiredUserRole(user) {
    return normalizeUserRole(user?.role || user?.Role || user?.role_key || user?.user_role) === requiredUserRole;
}

export function roleLabelFor(role) {
    return ({
        super_admin: 'Super Admin',
    })[role] || 'Super Admin';
}

export function normalizeUser(user, fallbackEmail = '') {
    if (! user) {
        return null;
    }

    const email = user.Email || user.email || user.username || fallbackEmail;
    const role = normalizeUserRole(user.role || user.role_key || user.Role || user.user_role);

    return {
        ...user,
        Name: user.Name || user.name || user.FullName || email || 'Unknown Username',
        Email: email,
        role,
        role_label: user.role_label || user.roleLabel || roleLabelFor(role),
    };
}

export function storedAuthUser() {
    const localUser = window.localStorage.getItem('user');

    if (localUser) {
        try {
            const user = JSON.parse(localUser);
            return hasRequiredUserRole(user) ? { ...user, role: requiredUserRole } : null;
        } catch {
            return null;
        }
    }

    try {
        const user = JSON.parse(window.sessionStorage.getItem(authStorageKey) || 'null');
        return hasRequiredUserRole(user) ? { ...user, role: requiredUserRole } : null;
    } catch {
        return null;
    }
}
