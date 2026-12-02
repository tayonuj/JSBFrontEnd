import { ref } from 'vue'
import notificationHandling from '../application/notificationHandling'

function readStoredToken() {
    const storedToken = localStorage.getItem('Token')

    if (!storedToken) {
        return ''
    }

    try {
        const parsedToken = JSON.parse(storedToken)
        return typeof parsedToken === 'string' ? parsedToken : storedToken
    } catch {
        return storedToken
    }
}

function readStoredUser() {
    const localUser = localStorage.getItem('user')

    if (!localUser) {
        return {}
    }

    try {
        return JSON.parse(localUser)
    } catch {
        return {}
    }
}

const generalAxiosRequest = async (
    url,
    payload = {},
    allowLoading = true,
    functionName = '',
    $loading,
    isRaw = false,
) => {
    let loader = null
    const jsonData = ref([])
    const user = readStoredUser()
    const token = readStoredToken()

    payload.headers = JSON.stringify({
        Accept: 'application/json',
        Authorization: token ? `Bearer ${token}` : '',
        'User-Email': user.Email || user.email || 'unknown_user@example.com',
        'User-Name': user.Name || user.name || 'Unknown Username',
        'User-Role': user.role || user.role_label || user.Role || 'Unknown Role',
        'x-api-key': 'logifortech',
        'Function-Name': functionName,
        'Project-ID': 'jsbadmin',
    })
    payload.is_raw = isRaw

    if (allowLoading && $loading) {
        loader = $loading.show()
    }

    try {
        const response = await fetch(`/api/v1/${url}`, {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content || '',
            },
            credentials: 'same-origin',
            body: JSON.stringify(payload),
        })
        const responseData = await response.json().catch(() => ({}))

        if (!response.ok) {
            throw new Error(responseData.message || responseData.error || 'Unable to complete the request.')
        }

        if (responseData && responseData.data) {
            jsonData.value = responseData.current_page ? responseData : responseData.data
        } else if (responseData) {
            jsonData.value = responseData
        } else {
            console.log('Error', JSON.stringify(responseData))
        }
    } catch (error) {
        notificationHandling('error', error.message)

        throw error
    } finally {
        if (loader) {
            loader.hide()
        }
    }

    return { json_data: jsonData }
}

export default generalAxiosRequest
