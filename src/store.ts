import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import { workspace } from './core/state'

const store = createStore(() => ({ state: workspace.state(), team: workspace.team() }))
workspace.subscribe(() => store.setState({ state: workspace.state(), team: workspace.team() }))

export function useWorkspace() {
  const { state, team } = useStore(store)
  return { ...state, team }
}

export { workspace }
