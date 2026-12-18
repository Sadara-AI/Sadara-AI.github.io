import type { ReactNode } from 'react'
import { Ico } from './components'

/**
 * One product card, shared by the products page and the wizard's picker, so a product looks the same
 * wherever it appears: a fixed 4:5 photo area with the photo fitted inside it, the name, the line under
 * it, then an optional action row pinned to the bottom. Equal heights across a row come from the card
 * filling its grid cell, so both pages get the same shape from the same markup.
 */
export function ProductCard({ name, sub, img, badges, selected, onClick, children }: {
  name: string
  sub: ReactNode
  img?: string
  badges?: ReactNode
  selected?: boolean
  onClick?: () => void
  children?: ReactNode
}) {
  const inner = (
    <>
      <span className="pcard__img">{img ? <img src={img} alt="" loading="lazy" /> : <Ico name="image" />}</span>
      <span className="pcard__body"><b>{name}</b><small>{sub}</small></span>
      {badges}
      {selected && <span className="pcard__check"><Ico name="check" /></span>}
      {children && <span className="pcard__acts">{children}</span>}
    </>
  )
  if (onClick) {
    return <button type="button" className={`pcard pcard--pick${selected ? ' is-on' : ''}`} aria-pressed={selected} onClick={onClick}>{inner}</button>
  }
  return <article className="pcard">{inner}</article>
}
