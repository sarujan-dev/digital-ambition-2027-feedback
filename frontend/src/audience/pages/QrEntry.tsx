import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getDeviceToken, setQrToken } from '../../lib/device'

/**
 * Landing page of the event QR code (/q/<token>). Stores the token on the phone and continues to the
 * normal welcome screen, removing the token from the address bar. On a paired tablet it changes nothing.
 */
export default function QrEntry() {
  const { token = '' } = useParams()
  const navigate = useNavigate()
  useEffect(() => {
    if (!getDeviceToken() && /^[A-Za-z0-9]{16,64}$/.test(token)) {
      setQrToken(token)
      sessionStorage.removeItem('da27.session') // start fresh for whoever scanned
    }
    navigate('/', { replace: true })
  }, [token, navigate])
  return null
}
