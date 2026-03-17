#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const BASE_URL = "https://ovc.catastro.meh.es/OVCServWeb/OVCWcfCallejero";

async function fetchCatastro(endpoint: string, params: Record<string, string>): Promise<string> {
    const url = new URL(`${BASE_URL}${endpoint}`);
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== "") {
            url.searchParams.append(key, value);
        }
    });
    
    const response = await fetch(url.toString());
    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.text();
}

const server = new McpServer({
    name: "catastro",
    version: "1.0.0",
});

// === PROMPT WITH INSTRUCTIONS ===

server.prompt(
    "how_to_search",
    "Instructions for searching properties in the Spanish Cadastral Registry",
    {},
    async () => ({
        messages: [{
            role: "assistant",
            content: {
                type: "text",
                text: `# How to Search Properties in the Spanish Cadastral Registry

## Recommended Flow for Searching by Address:

1. **First confirm the province**: Use \`listar_provincias\` if you're not sure of the exact province name
2. **Search for the municipality**: Use \`listar_municipios\` with the province name
3. **Search for the street**: Use \`listar_calles\` to find the street type (CL, AV, PS, etc.) and exact name
4. **Query the data**: Use \`consulta_direccion\` with all parameters

## Complete Example:

To search "Calle Mayor 42, piso 2, puerta 4, Madrid":

1. \`listar_municipios(provincia="MADRD", municipio="Madrid")\`
2. \`listar_calles(provincia="MADRD", municipio="MADRD", nombre_via="MAYOR")\`
   → This returns "CL MAYOR"
3. \`consulta_direccion(
     provincia="MADRD",
     municipio="MADRD", 
     tipo_via="CL",
     nombre_via="MAYOR",
     numero="42",
     planta="02",
     puerta="04"
   )\`

## Most Common Street Types:
- CL = Calle (Street)
- AV = Avenida (Avenue)
- PS = Paseo (Promenade)
- PZ = Plaza (Square)
- CM = Camino (Way)
- CR = Carretera (Road)
- GL = Glorieta (Roundabout)
- TR = Travesía (Traverse)

## Province Names (use UPPERCASE):
ALAVA, ALBACETE, ALICANTE, ALMERIA, ASTURIAS, AVILA, BADAJOZ, BARCELONA, BURGOS, 
CACERES, CADIZ, CANTABRIA, CASTELLON, CIUDAD REAL, CORDOBA, CORUÑA (A), CUENCA, 
GIRONA, GRANADA, GUADALAJARA, GUIPUZCOA, HUELVA, HUESCA, JAEN, LEON, LLEIDA, 
LUGO, MADRID, MALAGA, MURCIA, NAVARRA, OURENSE, PALENCIA, PALMAS (LAS), PONTEVEDRA, 
RIOJA (LA), SALAMANCA, SANTA CRUZ DE TENERIFE, SEGOVIA, SEVILLA, SORIA, TARRAGONA, 
TERUEL, TOLEDO, VALENCIA, VALLADOLID, VIZCAYA, ZAMORA, ZARAGOZA

## Alternative Searches:
- By cadastral reference: \`consulta_refcat(ref_cat="1234567VG1234A0001UR")\`
- By GPS coordinates: \`consulta_coordenadas(srs="EPSG:4326", x="-0.3764", y="39.4699")\`
- By polygon/plot (rural): \`consulta_poligono(provincia="...", municipio="...", poligono="...", parcela="...")\`
`
            }
        }]
    })
);

// === STREET DIRECTORY TOOLS BY DENOMINATION ===

server.tool(
    "listar_provincias",
    "Lists all Spanish provinces with their codes. USE IT FIRST if you don't know the exact province name.",
    {},
    async () => {
        const result = await fetchCatastro("/COVCCallejero.svc/rest/ObtenerProvincias", {});
        return { content: [{ type: "text", text: result }] };
    }
);

server.tool(
    "listar_municipios",
    "Lists municipalities in a province. Parameters: province (REQUIRED, in UPPERCASE e.g., VALENCIA, MADRID, BARCELONA), municipality (optional, to filter).",
    {
        provincia: z.string().describe("Province name in UPPERCASE (e.g., VALENCIA, MADRID, BARCELONA)"),
        municipio: z.string().optional().describe("Municipality name or part of the name to filter (optional)"),
    },
    async ({ provincia, municipio }) => {
        const result = await fetchCatastro("/COVCCallejero.svc/rest/ObtenerMunicipios", {
            Provincia: provincia.toUpperCase(),
            Municipio: municipio || "",
        });
        return { content: [{ type: "text", text: result }] };
    }
);

server.tool(
    "listar_calles",
    "Lists streets/roads in a municipality. USE IT to find the street type (CL, AV, PS...) and exact name before querying data. Parameters: province, municipality (REQUIRED), tipo_via and nombre_via (optional to filter).",
    {
        provincia: z.string().describe("Province name in UPPERCASE"),
        municipio: z.string().describe("Municipality name"),
        tipo_via: z.string().optional().describe("Street type: CL, AV, PS, PZ, CM, CR, GL, TR... (optional)"),
        nombre_via: z.string().optional().describe("Part of the street name to search (optional)"),
    },
    async ({ provincia, municipio, tipo_via, nombre_via }) => {
        const result = await fetchCatastro("/COVCCallejero.svc/rest/ObtenerCallejero", {
            Provincia: provincia.toUpperCase(),
            Municipio: municipio.toUpperCase(),
            TipoVia: tipo_via || "",
            NomVia: nombre_via || "",
        });
        return { content: [{ type: "text", text: result }] };
    }
);

server.tool(
    "listar_numeros",
    "Lists police numbers of a street and their cadastral references. Useful if you're not sure of the exact number.",
    {
        provincia: z.string().describe("Province name in UPPERCASE"),
        municipio: z.string().describe("Municipality name"),
        tipo_via: z.string().describe("Street type: CL, AV, PS, etc."),
        nombre_via: z.string().describe("Street name"),
        numero: z.string().describe("Number to search (shows nearby numbers if it doesn't exist)"),
    },
    async ({ provincia, municipio, tipo_via, nombre_via, numero }) => {
        const result = await fetchCatastro("/COVCCallejero.svc/rest/ObtenerNumerero", {
            Provincia: provincia.toUpperCase(),
            Municipio: municipio.toUpperCase(),
            TipoVia: tipo_via.toUpperCase(),
            NomVia: nombre_via.toUpperCase(),
            Numero: numero,
        });
        return { content: [{ type: "text", text: result }] };
    }
);

server.tool(
    "consulta_direccion",
    "Queries cadastral data of a property by its complete address. Returns: cadastral reference, use, surface area, coefficient, age, construction units. REQUIRED parameters: province, municipality, tipo_via, nombre_via, numero. Optional: bloque, escalera, planta, puerta.",
    {
        provincia: z.string().describe("Province in UPPERCASE (e.g., VALENCIA)"),
        municipio: z.string().describe("Municipality (e.g., VALENCIA)"),
        tipo_via: z.string().describe("Street type: CL, AV, PS, PZ, CM, CR, GL, TR..."),
        nombre_via: z.string().describe("Street name WITHOUT the type (e.g., MAYOR, not 'Calle Mayor')"),
        numero: z.string().describe("Police number"),
        bloque: z.string().optional().describe("Block (if applicable)"),
        escalera: z.string().optional().describe("Staircase (if applicable)"),
        planta: z.string().optional().describe("Floor (e.g., 01, 02, B, A)"),
        puerta: z.string().optional().describe("Door (e.g., 01, A, DR)"),
    },
    async ({ provincia, municipio, tipo_via, nombre_via, numero, bloque, escalera, planta, puerta }) => {
        const result = await fetchCatastro("/COVCCallejero.svc/rest/Consulta_DNPLOC", {
            Provincia: provincia.toUpperCase(),
            Municipio: municipio.toUpperCase(),
            Sigla: tipo_via.toUpperCase(),
            Calle: nombre_via.toUpperCase(),
            Numero: numero,
            Bloque: bloque || "",
            Escalera: escalera || "",
            Planta: planta || "",
            Puerta: puerta || "",
        });
        return { content: [{ type: "text", text: result }] };
    }
);

server.tool(
    "consulta_refcat",
    "Queries cadastral data by cadastral reference (14, 18 or 20 characters). Returns all property data.",
    {
        ref_cat: z.string().describe("Complete cadastral reference (14, 18 or 20 characters)"),
        provincia: z.string().optional().describe("Province (optional)"),
        municipio: z.string().optional().describe("Municipality (optional)"),
    },
    async ({ ref_cat, provincia, municipio }) => {
        const result = await fetchCatastro("/COVCCallejero.svc/rest/Consulta_DNPRC", {
            Provincia: provincia?.toUpperCase() || "",
            Municipio: municipio?.toUpperCase() || "",
            RefCat: ref_cat.toUpperCase(),
        });
        return { content: [{ type: "text", text: result }] };
    }
);

server.tool(
    "consulta_poligono",
    "Queries rural property data by polygon and plot.",
    {
        provincia: z.string().describe("Province in UPPERCASE"),
        municipio: z.string().describe("Municipality"),
        poligono: z.string().describe("Polygon number"),
        parcela: z.string().describe("Plot number"),
    },
    async ({ provincia, municipio, poligono, parcela }) => {
        const result = await fetchCatastro("/COVCCallejero.svc/rest/Consulta_DNPPP", {
            Provincia: provincia.toUpperCase(),
            Municipio: municipio.toUpperCase(),
            Poligono: poligono,
            Parcela: parcela,
        });
        return { content: [{ type: "text", text: result }] };
    }
);

// === COORDINATE TOOLS ===

server.tool(
    "consulta_coordenadas",
    "Finds the cadastral reference of a plot by its GPS coordinates. Parameters: srs (reference system, use EPSG:4326 for GPS), x (longitude), y (latitude).",
    {
        srs: z.string().describe("Reference system: EPSG:4326 (GPS/WGS84), EPSG:25830 (UTM ETRS89 zone 30)"),
        x: z.string().describe("X coordinate (longitude for GPS, e.g., -0.3764)"),
        y: z.string().describe("Y coordinate (latitude for GPS, e.g., 39.4699)"),
    },
    async ({ srs, x, y }) => {
        const result = await fetchCatastro("/COVCCoordenadas.svc/rest/Consulta_RCCOOR", {
            SRS: srs.toUpperCase(),
            CoorX: x,
            CoorY: y,
        });
        return { content: [{ type: "text", text: result }] };
    }
);

server.tool(
    "consulta_coordenadas_refcat",
    "Gets the centroid coordinates of a plot from its cadastral reference.",
    {
        ref_cat: z.string().describe("14-character cadastral reference"),
        srs: z.string().optional().describe("Output reference system (default is the Cadastre's)"),
    },
    async ({ ref_cat, srs }) => {
        const result = await fetchCatastro("/COVCCoordenadas.svc/rest/Consulta_CPMRC", {
            Provincia: "",
            Municipio: "",
            SRS: srs?.toUpperCase() || "",
            RefCat: ref_cat.toUpperCase(),
        });
        return { content: [{ type: "text", text: result }] };
    }
);

server.tool(
    "consulta_cercanos",
    "Finds nearby plots to coordinates with their distances.",
    {
        srs: z.string().describe("Reference system: EPSG:4326 for GPS"),
        x: z.string().describe("X coordinate (longitude)"),
        y: z.string().describe("Y coordinate (latitude)"),
    },
    async ({ srs, x, y }) => {
        const result = await fetchCatastro("/COVCCoordenadas.svc/rest/Consulta_RCCOOR_Distancia", {
            SRS: srs.toUpperCase(),
            CoorX: x,
            CoorY: y,
        });
        return { content: [{ type: "text", text: result }] };
    }
);

// === TOOLS BY CODES (advanced) ===

server.tool(
    "listar_municipios_ine",
    "Lists municipalities using INE codes. For advanced users.",
    {
        codigo_provincia: z.string().describe("INE code of the province (e.g., 46 for Valencia, 28 for Madrid)"),
        codigo_municipio_ine: z.string().optional().describe("INE code of the municipality (optional)"),
    },
    async ({ codigo_provincia, codigo_municipio_ine }) => {
        const result = await fetchCatastro("/COVCCallejeroCodigos.svc/rest/ObtenerMunicipiosCodigos", {
            CodigoProvincia: codigo_provincia,
            CodigoMunicipio: "",
            CodigoMunicipioINE: codigo_municipio_ine || "",
        });
        return { content: [{ type: "text", text: result }] };
    }
);

server.tool(
    "listar_calles_ine",
    "Lists streets using INE and street codes. For advanced users.",
    {
        codigo_provincia: z.string().describe("INE code of the province"),
        codigo_municipio_ine: z.string().describe("INE code of the municipality"),
        codigo_via: z.string().optional().describe("Street code (optional)"),
    },
    async ({ codigo_provincia, codigo_municipio_ine, codigo_via }) => {
        const result = await fetchCatastro("/COVCCallejeroCodigos.svc/rest/ObtenerCallejeroCodigos", {
            CodigoProvincia: codigo_provincia,
            CodigoMunicipio: "",
            CodigoMunicipioINE: codigo_municipio_ine,
            CodigoVia: codigo_via || "",
        });
        return { content: [{ type: "text", text: result }] };
    }
);

// === RESOURCES ===

server.resource(
    "provincias",
    "catastro://provincias",
    {
        mimeType: "application/json",
        description: "List of Spanish provinces with INE codes",
    },
    async () => ({
        contents: [{
            uri: "catastro://provincias",
            mimeType: "application/json",
            text: JSON.stringify({
                "01": "ALAVA",
                "02": "ALBACETE", 
                "03": "ALICANTE",
                "04": "ALMERIA",
                "05": "AVILA",
                "06": "BADAJOZ",
                "07": "ILLES BALEARS",
                "08": "BARCELONA",
                "09": "BURGOS",
                "10": "CACERES",
                "11": "CADIZ",
                "12": "CASTELLON",
                "13": "CIUDAD REAL",
                "14": "CORDOBA",
                "15": "CORUÑA (A)",
                "16": "CUENCA",
                "17": "GIRONA",
                "18": "GRANADA",
                "19": "GUADALAJARA",
                "20": "GUIPUZCOA",
                "21": "HUELVA",
                "22": "HUESCA",
                "23": "JAEN",
                "24": "LEON",
                "25": "LLEIDA",
                "26": "RIOJA (LA)",
                "27": "LUGO",
                "28": "Madrid",
                "29": "MALAGA",
                "30": "MURCIA",
                "31": "NAVARRA",
                "32": "OURENSE",
                "33": "ASTURIAS",
                "34": "PALENCIA",
                "35": "PALMAS (LAS)",
                "36": "PONTEVEDRA",
                "37": "SALAMANCA",
                "38": "SANTA CRUZ DE TENERIFE",
                "39": "CANTABRIA",
                "40": "SEGOVIA",
                "41": "SEVILLA",
                "42": "SORIA",
                "43": "TARRAGONA",
                "44": "TERUEL",
                "45": "TOLEDO",
                "46": "VALENCIA",
                "47": "VALLADOLID",
                "48": "VIZCAYA",
                "49": "ZAMORA",
                "50": "ZARAGOZA",
                "51": "CEUTA",
                "52": "MELILLA"
            }, null, 2),
        }],
    })
);

server.resource(
    "tipos-via",
    "catastro://tipos-via",
    {
        mimeType: "application/json",
        description: "Cadastral street type abbreviations",
    },
    async () => ({
        contents: [{
            uri: "catastro://tipos-via",
            mimeType: "application/json",
            text: JSON.stringify({
                "CL": "CALLE",
                "AV": "AVENIDA",
                "PS": "PASEO",
                "PZ": "PLAZA",
                "GL": "GLORIETA",
                "CM": "CAMINO",
                "CR": "CARRETERA",
                "TR": "TRAVESIA",
                "RB": "RAMBLA",
                "CJ": "CALLEJA/CALLEJON",
                "PJ": "PASAJE",
                "UR": "URBANIZACION",
                "PT": "PUENTE",
                "PQ": "PARQUE",
                "PR": "PROLONGACION",
                "RM": "RAMAL",
                "RP": "RAMPA",
                "RD": "RONDA",
                "GV": "GRAN VIA"
            }, null, 2),
        }],
    })
);

async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
}

main().catch((error) => {
    console.error("Fatal error:", error);
    process.exit(1);
});
