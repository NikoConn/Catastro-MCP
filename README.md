# MCP Catastro España

MCP (Model Context Protocol) server to query the Spanish Cadastral Registry through the free web services of the Electronic Headquarters of the Cadastre.

## Installation

```bash
npm install
npm run build
```

## Usage with opencode

```bash
opencode mcp add catastro node /path/to/mcp-catastro/dist/index.js
```

## Available Tools

### Address Search

| Tool | Description |
|------|-------------|
| `listar_provincias` | Lists all provinces with INE codes |
| `listar_municipios` | Lists municipalities in a province |
| `listar_calles` | Lists streets in a municipality (finds street type) |
| `listar_numeros` | Lists police numbers of a street |
| `consulta_direccion` | Cadastral data by complete address |
| `consulta_refcat` | Data by cadastral reference |
| `consulta_poligono` | Rural property data (polygon/plot) |

### Coordinates

| Tool | Description |
|------|-------------|
| `consulta_coordenadas` | Cadastral reference by GPS coordinates |
| `consulta_coordenadas_refcat` | Coordinates by cadastral reference |
| `consulta_cercanos` | Nearby plots to coordinates |

### Advanced (INE codes)

| Tool | Description |
|------|-------------|
| `listar_municipios_ine` | Municipalities by INE code |
| `listar_calles_ine` | Streets by INE codes |

## Recommended Search Flow

1. **Confirm province**: `listar_provincias()` if unsure
2. **Search municipality**: `listar_municipios(provincia="VALENCIA")`
3. **Search street**: `listar_calles(provincia="VALENCIA", municipio="VALENCIA", nombre_via="CANDELA")`
4. **Query data**: `consulta_direccion(...)` with all parameters

## Examples

### Search by Address

```
consulta_direccion(
  provincia="MADRD",
  municipio="MADRD",
  tipo_via="CL",
  nombre_via="MAYOR",
  numero="42",
  planta="02",
  puerta="04"
)
```

### Search by Cadastral Reference

```
consulta_refcat(ref_cat="1234567VG1234A0001UR")
```

### Search by GPS Coordinates

```
consulta_coordenadas(
  srs="EPSG:4326",
  x="-3.7038",
  y="40.4168"
)
```

### Search Rural Property

```
consulta_poligono(
  provincia="VALENCIA",
  municipio="CHELVA",
  poligono="1",
  parcela="15"
)
```

## Street Types

| Code | Type |
|------|------|
| CL | Calle (Street) |
| AV | Avenida (Avenue) |
| PS | Paseo (Promenade) |
| PZ | Plaza (Square) |
| GL | Glorieta (Roundabout) |
| CM | Camino (Way) |
| CR | Carretera (Road) |
| TR | Travesía (Traverse) |
| RB | Rambla |
| CJ | Calleja/Callejón |
| PJ | Pasaje |
| UR | Urbanización |

## Coordinate Systems (SRS)

| Code | Description |
|------|-------------|
| EPSG:4326 | GPS / WGS84 (latitude, longitude) |
| EPSG:4258 | ETRS89 |
| EPSG:25830 | UTM zone 30N ETRS89 |
| EPSG:23030 | UTM zone 30N ED50 |

## Provinces

Always use UPPERCASE:

```
ALAVA, ALBACETE, ALICANTE, ALMERIA, ASTURIAS, AVILA, BADAJOZ, BARCELONA, 
BURGOS, CACERES, CADIZ, CANTABRIA, CASTELLON, CIUDAD REAL, CORDOBA, 
CORUÑA (A), CUENCA, GIRONA, GRANADA, GUADALAJARA, GUIPUZCOA, HUELVA, 
HUESCA, JAEN, LEON, LLEIDA, LUGO, MADRID, MALAGA, MURCIA, NAVARRA, 
OURENSE, PALENCIA, PALMAS (LAS), PONTEVEDRA, RIOJA (LA), SALAMANCA, 
SANTA CRUZ DE TENERIFE, SEGOVIA, SEVILLA, SORIA, TARRAGONA, TERUEL, 
TOLEDO, VALENCIA, VALLADOLID, VIZCAYA, ZAMORA, ZARAGOZA
```

## Returned Data

A property query returns:
- **Cadastral reference** (unique identifier)
- **Type**: Urban (UR) or Rural (RU)
- **Complete tax address**
- **Use**: Residential, Commercial, Industrial, etc.
- **Property surface area** (m²)
- **Participation coefficient** (%)
- **Age** (year)
- **Construction units**: staircase, floor, door, surface
- **Property data**: land surface, graphic information

## MCP Resources

- `catastro://provincias` - Province INE codes
- `catastro://tipos-via` - Street type abbreviations

## MCP Prompt

- `how_to_search` - Detailed search instructions

## Official API

This MCP uses the Cadastre's free web services:
- Documentation: [https://www.catastro.hazienda.gob.es/ws/Webservices_Libres.pdf](https://www.catastro.hacienda.gob.es/ws/Webservices_Libres.pdf)
- WSDL: [http://ovc.catastro.meh.es/OVCServWeb/OVCWcfCallejero/COVCCallejero.svc](http://ovc.catastro.meh.es/OVCServWeb/OVCWcfCallejero/COVCCallejero.svc)

## License

MIT
