import { afterAll, afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

import { socketClient } from '@/integrations/websocket/socket-client'

afterEach(() => {
  cleanup()
  socketClient.disconnect()
})

afterAll(() => {
  socketClient.disconnect()
})
