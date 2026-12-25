import type { ReactNode } from 'react'
import type { Role, User } from './api'
import Activity from './screens/Activity'
import Cases from './screens/Cases'
import Papers from './screens/Papers'
import People from './screens/People'
import Release from './screens/Release'
import Trace from './screens/Trace'

export type Tab = { label: string; render: (user: User) => ReactNode }
export type Variant = { intro: string; roles: Role[]; tabs: Tab[] }

const release: Tab = { label: 'Release', render: (user) => <Release user={user} /> }

// Which app shows what. The server enforces the same roles on every request.
export const VARIANTS: Record<string, Variant> = {
  authority: {
    intro: 'TraceMark for the exam authority', roles: ['authority'],
    tabs: [{ label: 'Papers', render: () => <Papers /> }, release, { label: 'People', render: (user) => <People user={user} /> }, { label: 'Activity', render: () => <Activity /> }],
  },
  centre: { intro: 'TraceMark for superintendents and observers', roles: ['superintendent', 'observer'], tabs: [release] },
  investigator: {
    intro: 'TraceMark for investigators', roles: ['investigator', 'authority'],
    tabs: [{ label: 'Trace', render: () => <Trace /> }, { label: 'Cases', render: () => <Cases /> }],
  },
}
