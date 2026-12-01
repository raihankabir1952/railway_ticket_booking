import { stationCollection, type Station } from "./station.model.ts";


const loadAllStations = async (): Promise<Station[]> =>{
    const cursor = stationCollection.find();
    return cursor.toArray();
}
export default {
    loadAllStations,
}