import { buildAptiva, buildAptivaS, buildIbmAt, buildIbmPc, buildPs2Desktop, buildPs2Tower } from './computers/ibm.js';
import {
    buildCompaqPortable, buildDeskpro386, buildDeskpro386s, buildDeskproEn, buildPresario5000, buildPresarioCds,
    buildProLiant,
} from './computers/compaq.js';
import { buildDimensionDesktop, buildDimensionTower, buildOptiPlex } from './computers/dell.js';
import { buildGatewayDesktop, buildGatewayTower } from './computers/gateway.js';
import { buildAmstrad, buildClone, buildLegend, buildRack } from './computers/others.js';
import { buildUltra1 } from './computers/sun.js';

const BUILDERS = {
    ibmPc: buildIbmPc,
    ibmAt: buildIbmAt,
    ps2Desktop: buildPs2Desktop,
    ps2Tower: buildPs2Tower,
    aptiva: buildAptiva,
    aptivaS: buildAptivaS,
    compaqPortable: buildCompaqPortable,
    deskpro386: buildDeskpro386,
    deskpro386s: buildDeskpro386s,
    presarioCds: buildPresarioCds,
    proLiant: buildProLiant,
    deskproEn: buildDeskproEn,
    presario5000: buildPresario5000,
    dimensionDesktop: buildDimensionDesktop,
    optiPlex: buildOptiPlex,
    dimensionTower: buildDimensionTower,
    gatewayDesktop: buildGatewayDesktop,
    gatewayTower: buildGatewayTower,
    amstrad: buildAmstrad,
    legend: buildLegend,
    clone: buildClone,
    ultra1: buildUltra1,
    rack: buildRack,
};

export function buildComputer(station) {
    BUILDERS[station.exhibit.look.build](station.model, station);
}
