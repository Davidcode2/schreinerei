import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@/test/utils"
import { OnboardingCompletePage } from "./OnboardingCompletePage"
import { useOnboardingSession } from "@/lib/api/hooks"

vi.mock("@/lib/api/hooks", () => ({
  useOnboardingSession: vi.fn((sessionId: string | null) => ({
    data: sessionId
      ? {
          session_id: sessionId,
          organization_slug: "schreinerei-beispiel",
          status: "completed",
          error_message: null,
        }
      : undefined,
    isLoading: false,
    error: null,
  })),
}))

describe("OnboardingCompletePage", () => {
  it("shows a missing session message when the query param is absent", () => {
    window.history.pushState({}, "", "/onboarding/complete")

    render(<OnboardingCompletePage />)

    expect(screen.getByText(/session-id fehlt/i)).toBeInTheDocument()
  })

  it("explains that the user should finish signup via the email after provisioning completed", () => {
    window.history.pushState({}, "", "/onboarding/complete?session=session-1")

    render(<OnboardingCompletePage />)

    expect(screen.getByText(/ihre organisation ist bereit/i)).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 1, name: /ihre organisation ist bereit/i })).toBeInTheDocument()
    expect(screen.getByText(/schreinerei-beispiel/i)).toBeInTheDocument()
    expect(
      screen.getByText(/sie erhalten in kürze eine einladung per e-mail/i)
    ).toBeInTheDocument()
    expect(screen.getByText(/spam-ordner/i)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /weiter zur anmeldung/i })).not.toBeInTheDocument()
  })

  it("keeps the pending state separate from the success state", () => {
    vi.mocked(useOnboardingSession).mockReturnValueOnce({
      data: { session_id: "session-1", organization_slug: "beispiel", status: "provisioning", error_message: null },
      isLoading: false,
      error: null,
    } as ReturnType<typeof useOnboardingSession>)
    window.history.pushState({}, "", "/onboarding/complete?session=session-1")

    render(<OnboardingCompletePage />)

    expect(screen.getByText(/organisation und einladung werden erstellt/i)).toBeInTheDocument()
    expect(screen.getByText(/status automatisch/i)).toBeInTheDocument()
    expect(screen.queryByText(/einrichtung erfolgreich/i)).not.toBeInTheDocument()
  })

  it("shows retry guidance instead of success when provisioning fails", () => {
    vi.mocked(useOnboardingSession).mockReturnValueOnce({
      data: { session_id: "session-1", organization_slug: "beispiel", status: "keycloak_failed", error_message: "Fehler" },
      isLoading: false,
      error: null,
    } as ReturnType<typeof useOnboardingSession>)
    window.history.pushState({}, "", "/onboarding/complete?session=session-1")

    render(<OnboardingCompletePage />)

    expect(screen.getByText(/organisation konnte nicht erstellt werden/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /onboarding erneut starten/i })).toBeInTheDocument()
    expect(screen.queryByText(/einrichtung erfolgreich/i)).not.toBeInTheDocument()
  })
})
