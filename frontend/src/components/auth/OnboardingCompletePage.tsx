import { Link, useSearchParams } from "react-router-dom"
import { AlertTriangle, Building2, Check, ChevronLeft, Loader2, Mail, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useOnboardingSession } from "@/lib/api/hooks"

const STATUS_COPY: Record<string, string> = {
  pending_payment: "Zahlung wird bestätigt.",
  payment_confirmed: "Zahlung bestätigt, Organisation wird vorbereitet.",
  provisioning: "Organisation und Einladung werden erstellt.",
  completed: "Ihre Organisation ist bereit.",
  payment_failed: "Die Zahlung wurde nicht bestätigt.",
  keycloak_failed: "Die Organisation konnte nicht erstellt werden.",
}

function statusMessage(status?: string) {
  return status ? STATUS_COPY[status] ?? "Status wird geladen." : "Status wird geladen."
}

function CompletionSuccess({ organization, errorMessage }: { organization: string; errorMessage?: string | null }) {
  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="relative overflow-hidden bg-accent/60 px-6 pb-8 pt-9 sm:px-8">
        <Sparkles aria-hidden="true" className="absolute right-8 top-8 h-6 w-6 text-primary/40" />
        <div aria-hidden="true" className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
          <Check className="h-7 w-7" strokeWidth={2.5} />
        </div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          Einrichtung erfolgreich
        </p>
        <h1 className="text-balance font-display text-3xl leading-tight tracking-tight sm:text-4xl">
          Ihre Organisation ist bereit.
        </h1>
        <p className="mt-3 break-words text-sm text-muted-foreground">
          Willkommen bei Schreinerei, {organization}!
        </p>
      </div>

      <div className="space-y-6 px-6 py-7 sm:px-8">
        <div className="flex items-start gap-4">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
            <Mail className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-semibold">Als Nächstes: Postfach prüfen</h2>
            <p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">
              Sie erhalten in Kürze eine Einladung per E-Mail. Öffnen Sie den Link in der
              Nachricht, um Ihre Registrierung abzuschließen und Ihr Passwort zu setzen.
            </p>
          </div>
        </div>
        <p className="border-t pt-5 text-pretty text-sm leading-relaxed text-muted-foreground">
          Noch keine E-Mail da? Prüfen Sie nach einigen Minuten bitte auch Ihren Spam-Ordner.
        </p>
        {errorMessage && <p className="text-sm text-destructive">{errorMessage}</p>}
      </div>
    </div>
  )
}

export function OnboardingCompletePage() {
  const [searchParams] = useSearchParams()
  const sessionId = searchParams.get("session")
  const { data, isLoading, error } = useOnboardingSession(sessionId)

  const isCompleted = data?.status === "completed"
  const isFailed = data?.status === "payment_failed" || data?.status === "keycloak_failed"

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center">
        <Link
          to="/login"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" />
          Zur Anmeldung
        </Link>

        {isCompleted && data ? (
          <CompletionSuccess organization={data.organization_slug} errorMessage={data.error_message} />
        ) : (
        <Card>
          <CardHeader className="space-y-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-accent">
              {isFailed ? (
                <AlertTriangle className="h-5 w-5 text-destructive" />
              ) : (
                <Building2 className="h-5 w-5" />
              )}
            </span>
            <div>
              <CardTitle className="font-display text-2xl" role="heading" aria-level={1}>
                Onboarding abschließen
              </CardTitle>
              <CardDescription className="mt-2">
                {sessionId
                  ? "Wir prüfen den Status Ihrer neuen Organisation."
                  : "Die Rückkehr aus dem Checkout enthält keine Session-ID."}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {!sessionId && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                Session-ID fehlt. Starten Sie das Onboarding erneut.
              </div>
            )}

            {sessionId && isLoading && (
              <div className="flex items-center justify-center gap-3 rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Status wird geladen
              </div>
            )}

            {sessionId && error && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                {error.message || "Onboarding-Status konnte nicht geladen werden."}
              </div>
            )}

            {data && (
              <>
                <div className="rounded-lg border bg-muted/30 p-4">
                  <div className="text-sm font-medium">{statusMessage(data.status)}</div>
                  <div className="mt-1 text-sm text-muted-foreground">
                    Organisation: {data.organization_slug}
                  </div>
                  {data.error_message && (
                    <div className="mt-2 text-sm text-destructive">{data.error_message}</div>
                  )}
                </div>

                {isFailed ? (
                  <Link to="/signup" className="block">
                    <Button className="w-full" variant="outline">
                      Onboarding erneut starten
                    </Button>
                  </Link>
                ) : (
                  <div className="flex items-center justify-center gap-3 rounded-lg border bg-muted/20 p-4 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Wir aktualisieren den Status automatisch.
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
        )}
      </div>
    </div>
  )
}
