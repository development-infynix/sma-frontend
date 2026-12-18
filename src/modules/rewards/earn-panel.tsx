import { useState, type ComponentType } from 'react'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { ChevronRight, X } from 'lucide-react'
import { GiBroom } from 'react-icons/gi'
import { MdAutoAwesome, MdChecklist, MdEmojiEvents, MdFactCheck, MdWorkspacePremium } from 'react-icons/md'
import { getPointsRules, pointsLabel, type PointsRules } from '@/api/points'
import { Loader } from '@/defaultcomponents/loader'
import { useLoad } from '@/lib/use-load'

type Glyph = ComponentType<{ size?: number; 'aria-hidden'?: boolean | 'true' | 'false' }>

/** Placeholders until each is specified. */
const LATER: Array<{ name: string; icon: Glyph; about: string }> = [
  { name: 'Cross verifications', icon: MdFactCheck, about: 'Points for cross verifications' },
  { name: 'Contests', icon: MdEmojiEvents, about: 'Points for contests' },
  { name: 'Deep clean', icon: GiBroom, about: 'Points for deep cleaning' },
  { name: 'Points to stars', icon: MdAutoAwesome, about: 'How points turn into stars' },
  { name: 'Star of the month', icon: MdWorkspacePremium, about: 'The month’s star' },
]

/** Every way to earn and use points, a card each. Checklists opens its points as set now; the others come later. */
export function EarnPanel({ isAdmin }: { isAdmin: boolean }) {
  const [open, setOpen] = useState(false)
  const view = useLoad('rewards-rules', getPointsRules)
  const total = (view.data?.checklists ?? []).reduce((sum, list) => sum + (list.points ?? 0), 0)
  return (
    <>
      <ul className="reward-alloc" aria-label="Allocation">
        <li>
          <button type="button" className="reward-card reward-alloc__card" onClick={() => setOpen(true)}>
            <CardText name="Checklists" icon={MdChecklist} about="Points for an approved checklist day" />
            <span className="reward-alloc__foot">
              {view.error ? 'Could not load'
                : !view.data ? 'Loading…'
                : total ? <strong>{pointsLabel(total)} a day</strong>
                : 'No points set'}
              <ChevronRight aria-hidden="true" size={16} />
            </span>
          </button>
        </li>
        {LATER.map((card) => (
          <li key={card.name}>
            <div className="reward-card reward-alloc__card">
              <CardText {...card} />
              <span className="reward-alloc__foot">Not set up yet</span>
            </div>
          </li>
        ))}
      </ul>
      <Drawer side="right" open={open} onOpenChange={setOpen}>
        <DrawerBackdrop className="shell-drawer__backdrop" />
        <DrawerContent className="user-drawer">
          <div className="user-drawer__head user-drawer__head--compact">
            <DrawerTitle className="user-drawer__title">Checklists</DrawerTitle>
            <DrawerClose className="shell-icon-button" aria-label="Close checklists" title="Close">
              <X aria-hidden="true" size={20} />
            </DrawerClose>
          </div>
          <div className="user-drawer__body">
            {view.error ? <p className="user-form__error" role="alert">{view.error}</p>
              : !view.data ? <Loader label="Loading points…" />
              : <ChecklistPoints rules={view.data} isAdmin={isAdmin} />}
          </div>
        </DrawerContent>
      </Drawer>
    </>
  )
}

function CardText({ name, icon: Icon, about }: { name: string; icon: Glyph; about: string }) {
  return (
    <>
      <span className="reward-alloc__icon"><Icon aria-hidden="true" size={22} /></span>
      <span className="reward-row__text">
        <span className="reward-alloc__name">{name}</span>
        <span className="reward-alloc__about">{about}</span>
      </span>
    </>
  )
}

/** What each checklist gives, read only (admin changes it in Checklists). */
function ChecklistPoints({ rules, isAdmin }: { rules: PointsRules; isAdmin: boolean }) {
  const giving = rules.checklists.filter((list) => list.points)
  const without = rules.checklists.filter((list) => !list.points)
  return (
    <div className="reward-earn">
      <p className="reward-earn__intro">
        When a salon’s day gets its final approval, each checklist gives its points to every staff member and the manager of that salon.
      </p>
      {giving.map((list) => (
        <section key={list.id} className="reward-card" aria-label={list.name}>
          <div className="reward-days__head">
            <h3>{list.name}</h3>
            <span>{pointsLabel(list.points!)} a day</span>
          </div>
          <ul className="reward-days__list">
            {list.items.filter((item) => item.points).map((item) => (
              <li key={item.id}>
                <span className="reward-row__text">{item.text}</span>
                <span className="reward-row__points">+{item.points}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {isAdmin && without.length > 0 && (
        <p className="reward-earn__intro">No points set: {without.map((list) => list.name).join(', ')}. Set them in Checklists, under Edit checklists.</p>
      )}
      {!isAdmin && !giving.length && <p className="reward-earn__intro">No checklist gives points yet.</p>}
    </div>
  )
}
