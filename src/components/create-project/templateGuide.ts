/*
 * How each Template is offered in Create a Project step 2 (owner design 2026-12-18): by how visitors explore the place,
 * not by the Template's technical name. Keyed by the Template key's family, so a new version keeps its copy; a Template
 * not listed here is shown with its own name and description from `GET /templates`.
 */
import { Landmark, LayoutTemplate, Map, Route, type LucideIcon } from "lucide-vue-next";

export interface TemplateGuide {
  /** Sort order of the cards: museum, open area, area with sites. */
  order: number;
  icon: LucideIcon;
  name: string;
  description: string;
  /** What sets it apart: a name and one line on what it does. */
  features: { name: string; note: string }[];
  /** What it shares with the other Templates, in one line. */
  also: string;
  /** Kinds of place it fits, for the "See examples" dialog. */
  examples: string[];
}

const GUIDES: { prefix: string; guide: TemplateGuide }[] = [
  {
    prefix: "museum",
    guide: {
      order: 0,
      icon: Landmark,
      name: "Museum or site",
      description: "Visitors go from exhibit to exhibit, indoors or in the open, and find their way on a plan.",
      features: [{ name: "Floor and site plans", note: "plans of floors, galleries or excavation areas, with every exhibit placed on them" }],
      also: "exhibits, routes, guides, events, search, offline content",
      examples: [
        "A museum with permanent and temporary galleries",
        "An archaeological site, visited monument by monument",
        "An exhibition hall or a cultural centre",
        "A historic building, such as a castle or a monastery",
      ],
    },
  },
  {
    prefix: "outdoor",
    guide: {
      order: 1,
      icon: Map,
      name: "Open area",
      description: "Visitors explore a wide area freely and find their way on a geographic map.",
      features: [
        { name: "Maps", note: "geographic maps that keep working offline" },
        { name: "Location triggers", note: "content opens as visitors reach a spot" },
      ],
      also: "points of interest, exhibits, routes, guides, events, search, offline content",
      examples: [
        "An island or a region with its sights",
        "A walking tour of a city centre",
        "A nature park with hiking trails",
        "A wine or food route through villages",
      ],
    },
  },
  {
    prefix: "multi-region",
    guide: {
      order: 2,
      icon: Route,
      name: "Area with sites",
      description: "Visitors cross an area on a map and step into places with exhibits along the way.",
      features: [
        { name: "Maps and Location triggers", note: "for the way between places" },
        { name: "Floor and site plans", note: "inside each place, with its exhibits" },
      ],
      also: "points of interest, exhibits, routes, guides, events, search, offline content",
      examples: [
        "An island route that stops at its museums",
        "A trail linking several archaeological sites",
        "A city tour that includes a museum visit",
        "A national park with a visitor centre",
      ],
    },
  },
];

export function templateGuide(template: { key: string; name: string; description: string }): TemplateGuide {
  return (
    GUIDES.find((g) => template.key.startsWith(g.prefix))?.guide ?? {
      order: GUIDES.length,
      icon: LayoutTemplate,
      name: template.name,
      description: template.description,
      features: [],
      also: "",
      examples: [],
    }
  );
}
