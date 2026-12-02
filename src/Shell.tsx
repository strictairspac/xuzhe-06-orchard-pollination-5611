import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import type { Role, Team } from './core/types'
import { meta, roles, routes } from './core/workspace'
import { useWorkspace, workspace } from './store'
import WorkspaceRoutes from './router'

export default function Shell() {
  const { role, team } = useWorkspace()
  const [error, setError] = useState('')
  return <div className="shell">
    <header className="masthead">
      <Link className="brand" to="/"><span className="brand-mark" aria-hidden="true">{meta.brand.slice(0, 1)}</span>{meta.brand}</Link>
      <nav aria-label="业务模块">
        {routes.map((path, index) => <NavLink key={path} to={path} end>{meta.modules[index]}</NavLink>)}
      </nav>
      <div className="switch-cluster">
        <label className="switch-role">当前班组<select value={team} onChange={event => workspace.setTeam(event.target.value as Team)}>
          <option value="north">北班</option>
          <option value="south">南班</option>
        </select></label>
        <label className="switch-role">演示身份<select value={role} onChange={event => setError(workspace.role(event.target.value as Role))}>
          {roles.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select></label>
      </div>
    </header>
    {error && <p className="feedback" role="alert">{error}</p>}
    <WorkspaceRoutes />
  </div>
}
