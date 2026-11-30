import { paymentsCollection } from "./payment.model.ts"

const loadAllPayments = async() =>{
    const cursor = paymentsCollection.find();
    const res = await cursor.toArray();
    return res
}

export default {
    loadAllPayments
}