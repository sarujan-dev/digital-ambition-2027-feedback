import logo from '../../assets/brand/logo-horizontal.svg'
import icon from '../../assets/brand/icon.svg'

/** The official AI Horizon 2026 logo, unaltered. On dark backgrounds it sits on a white plate to keep its original colours. */
export function Logo({ className = 'h-14', plate = false }: { className?: string; plate?: boolean }) {
  const img = <img src={logo} alt="AI Horizon 2026" className={`${className} w-auto`} draggable={false} />
  return plate ? <div className="inline-flex rounded-2xl bg-white px-5 py-3 shadow-lg shadow-black/20">{img}</div> : img
}

export function LogoIcon({ className = 'h-8' }: { className?: string }) {
  return <img src={icon} alt="" aria-hidden className={`${className} w-auto`} draggable={false} />
}
