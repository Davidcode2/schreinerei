import { createRoot } from "react-dom/client"
import { Input } from "../../src/components/ui/input"
import { Textarea } from "../../src/components/ui/textarea"
import { Select, SelectTrigger, SelectValue } from "../../src/components/ui/select"
import "../../src/index.css"

createRoot(document.getElementById("root")!).render(
  <div style={{ width: 300, overflowY: "auto" }}>
    <Input aria-label="Menge" type="number" />
    <Textarea aria-label="Notizen" />
    <Select>
      <SelectTrigger aria-label="Kategorie"><SelectValue placeholder="Wählen" /></SelectTrigger>
    </Select>
  </div>
)
