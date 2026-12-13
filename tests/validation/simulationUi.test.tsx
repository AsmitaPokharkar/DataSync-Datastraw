// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { SimulationPanel } from '../../src/features/roster/SimulationPanel'
import { buildScenarioBMultiResource } from '../../src/services/scheduling'

describe('SimulationPanel UI Report', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders Scenario A and Scenario B before-and-after reports while keeping published roster untouched', () => {
    const { input } = buildScenarioBMultiResource()

    render(
      <SimulationPanel workspaceInput={input} currentRosterResult={null} />,
    )

    // Defaults to Scenario A report
    expect(
      screen.getByText(/scenario a — single-resource brand/i),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/published roster untouched/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/coverage broken/i)).toBeInTheDocument()
    expect(
      screen.getAllByText(/none exists \(unassigned staff excluded\)/i).length,
    ).toBe(2)

    // Switch to Scenario B report
    fireEvent.click(
      screen.getByRole('button', { name: /run scenario b \(multi-resource\)/i }),
    )

    expect(
      screen.getByText(/scenario b — multi-resource brand/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/^coverage maintained$/i)).toBeInTheDocument()
    expect(
      screen.getByText(/zero unresolved mandatory conflicts/i),
    ).toBeInTheDocument()
  })
})
