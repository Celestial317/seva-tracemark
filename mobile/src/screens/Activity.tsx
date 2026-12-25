import { listAudit, when } from '../api'
import { Card, Notice, Screen, T, useLoad } from '../ui'

export default function Activity() {
  const { data, error, reload } = useLoad(listAudit)
  return (
    <Screen title="Activity" intro="The last 50 events, newest first." refresh={reload}>
      {error !== '' && <Notice>{error}</Notice>}
      {data?.events.slice(0, 50).map((e) => (
        <Card key={e.id}>
          <T>{e.username} {e.action}{e.centre_id && `, ${e.centre_id}`}</T>
          <T kind="small">{when(e.at)}{e.detail !== '' && `, ${e.detail}`}</T>
        </Card>
      ))}
    </Screen>
  )
}
