import type { Category } from "@/types/Awards";
import { NOMINEES } from "./Nominees";

export const HISTORICAL_CATEGORIES_NAMES: Record<string, string> = {
    "mas-generoso": "Más generoso",
    "mas-censurado": "Más censurado",
    "mas-activos": "Más activo",
    "mas-alegre-del-chat": "Más alegre del chat",
    "mas-creativo": "Más creativo",
    "mas-fachero": "Más fachero",
    "mas-companero": "Más compañero",
    "mas-querido": "Más querido",
    "mas-tryhard": "Más tryhard",
    "mas-dispuesto": "Más dispuesto",
    "mas-hater": "Más hater",
    "mas-suertudo": "Más suertudo",
    "mas-fieles": "Más fieles",
    "mas-divertido": "Más divertido",
    "mas-apasionado": "Más apasionado",
    "joven-promesa": "Joven promesa",
    "streamer-destacado": "Streamer destacado",
    "mejor-moderador": "Mejor moderador",
    "mejor-evento": "Mejor evento",
    "reconocimientos": "Reconocimientos",
};

export const CATEGORIES: Category[] = [
    {
        id: "mas-generoso",
        name: "Más generoso",
        nominees: [
            { id: NOMINEES["vitocorleonejr33"].username },
            { id: NOMINEES["mfernandap18"].username },
            { id: NOMINEES["terfasde28"].username },
            { id: NOMINEES["gonzaag3"].username },
            { id: NOMINEES["alvin_a_secas"].username },
            { id: NOMINEES["mativa_12"].username },
            { id: NOMINEES["1_cae_1"].username },
        ]
    },
    {
        id: "mas-censurado",
        name: "Más censurado",
        nominees: [
            { id: NOMINEES["rossjtvok"].username },
            { id: NOMINEES["lucky_seven_7s"].username },
            { id: NOMINEES["juniordexzx"].username },
            { id: NOMINEES["lil1uukz"].username },
            { id: NOMINEES["omeguinhagg"].username },
            { id: NOMINEES["the_darkmoon"].username },
            { id: NOMINEES["luixislax"].username },
        ]
    },
    {
        id: "mas-activos",
        name: "Más activo",
        nominees: [
            { id: NOMINEES["eligil32"].username },
            { id: NOMINEES["mfernandap18"].username },
            { id: NOMINEES["lockoco"].username },
            { id: NOMINEES["iiiiiiikingiiiiiii"].username },
            { id: NOMINEES["musidemod"].username },
            { id: NOMINEES["soypipuu"].username },
            { id: NOMINEES["andruxnorris_"].username },
        ]
    },
    {
        id: "streamer-destacado",
        name: "Streamer destacado",
        nominees: [
            { id: NOMINEES["shadowmaxuy"].username },
            { id: NOMINEES["donmostacho"].username },
            { id: NOMINEES["alexbritos47"].username },
            { id: NOMINEES["valeriamjj"].username },
            { id: NOMINEES["omeguinhagg"].username },
            { id: NOMINEES["4lexinn"].username },
            { id: NOMINEES["pipowari"].username },
        ]
    },
    {
        id: "mejor-moderador",
        name: "Mejor moderador",
        nominees: [
            { id: NOMINEES["h0ru5_"].username },
            { id: NOMINEES["facutoloza_"].username },
            { id: NOMINEES["girl_gamer0__"].username },
            { id: NOMINEES["charly7"].username },
            { id: NOMINEES["alexitoo_uy"].username },
            { id: NOMINEES["bradterra"].username },
            { id: NOMINEES["queen_judith"].username },
        ]
    },
    {
        id: "mas-fachero",
        name: "Más fachero",
        nominees: [
            { id: NOMINEES["lettodina"].username },
            { id: NOMINEES["m1dorito"].username },
            { id: NOMINEES["yosoysecond"].username },
            { id: NOMINEES["lachunnii"].username },
            { id: NOMINEES["lizfix94"].username },
            { id: NOMINEES["airinsitaa"].username },
            { id: NOMINEES["cuervolking"].username },
        ]
    },
    {
        id: "mas-companero",
        name: "Más compañero",
        nominees: [
            { id: NOMINEES["csilveira10"].username },
            { id: NOMINEES["romisdraws"].username },
            { id: NOMINEES["gonzalo125823"].username },
            { id: NOMINEES["1891monky"].username },
            { id: NOMINEES["yeniialonso"].username },
            { id: NOMINEES["robertito_"].username },
            { id: NOMINEES["73nsh1"].username },
        ]
    },
    {
        id: "mas-tryhard",
        name: "Más tryhard",
        nominees: [
            { id: NOMINEES["thiagcd"].username },
            { id: NOMINEES["zfredezdexgame"].username },
            { id: NOMINEES["garl1x"].username },
            { id: NOMINEES["itzherlan"].username },
            { id: NOMINEES["kunitas08"].username },
            { id: NOMINEES["itzcelk"].username },
            { id: NOMINEES["maurimax96"].username },
            { id: NOMINEES["tommysl18"].username },
        ]
    },
    {
        id: "mas-querido",
        name: "Más querido",
        nominees: [
            { id: NOMINEES["tinoenvivo"].username },
            { id: NOMINEES["syscrak10"].username },
            { id: NOMINEES["eldeadpool__uruguayo"].username },
            { id: NOMINEES["agustinauy"].username },
            { id: NOMINEES["faku_zarate"].username },
            { id: NOMINEES["khalikuy"].username },
            { id: NOMINEES["chibitacantv"].username },
        ]
    },
    {
        id: "joven-promesa",
        name: "Joven promesa",
        nominees: [
            { id: NOMINEES["mochescv"].username },
            { id: NOMINEES["yunsker"].username },
            { id: NOMINEES["juliantoloza7"].username },
            { id: NOMINEES["boyfriendarg2004"].username },
            { id: NOMINEES["leuhan_mp3"].username },
            { id: NOMINEES["plaxs331"].username },
            { id: NOMINEES["nawuel_gd"].username },
        ]
    },
    {
        id: "mas-apasionado",
        name: "Más apasionado",
        nominees: [
            { id: NOMINEES["drea2819tw"].username },
            { id: NOMINEES["tuflakito77"].username },
            { id: NOMINEES["capibaramaster01"].username },
            { id: NOMINEES["chavaza"].username },
            { id: NOMINEES["anditwm"].username },
            { id: NOMINEES["blackyl0l"].username },
            { id: NOMINEES["sprints_0"].username },
            { id: NOMINEES["hondaauy"].username },
        ]
    },
    {
        id: "mas-creativo",
        name: "Más creativo",
        nominees: [
            { id: NOMINEES["ravioldev"].username },
            { id: NOMINEES["vegakko"].username },
            { id: NOMINEES["el_nono_javi"].username },
            { id: NOMINEES["ssl4y"].username },
            { id: NOMINEES["slaven_rip_leon_leolee"].username },
            { id: NOMINEES["nenemalo2509"].username },
            { id: NOMINEES["presstart_x"].username },
        ]
    },
    {
        id: "mejor-evento",
        name: "Mejor evento",
        isEventsCategory: true,
        nominees: [
            { id: NOMINEES["saltocraft_extremo_4"].username },
            { id: NOMINEES["innovation_8"].username },
            { id: NOMINEES["rustico_7"].username },
            { id: NOMINEES["torneo_rocket_league"].username },
            { id: NOMINEES["hytale_saltano"].username },
            { id: NOMINEES["saltocraft_extremo_express_2"].username },
        ]
    },
    {
        id: "reconocimientos",
        name: "Reconocimientos",
        isInternal: true,
        nominees: [
            { id: NOMINEES["bypolaquito"].username },
            { id: NOMINEES["julianmartinr"].username },
            { id: NOMINEES["denver17_"].username },
            { id: NOMINEES["nzerrikuy"].username },
        ]
    },
];

/** Categorías públicas: las únicas votables y mostrables fuera del admin. */
export const PUBLIC_CATEGORIES: Category[] = CATEGORIES.filter((c) => !c.isInternal);

export const isInternalCategory = (categoryId: string): boolean =>
    CATEGORIES.some((c) => c.id === categoryId && c.isInternal);
