
declare module "sslcommerz-lts" {
  interface SSLCommerzResponse {
    status: string;
    GatewayPageURL?: string;
    sessionkey?: string;
    failedreason?: string;
  }


  interface SSLCommerzResponse {
    status: string;
    GatewayPageURL?: string;
    sessionkey?: string;
    failedreason?: string;

    tran_id?: string;
    val_id?: string;
    amount?: string;
    currency?: string;
    risk_level?: string;
    bank_tran_id?: string;
    tran_date?: string;
  }


  class SSLCommerzPayment {
    constructor(
      storeId: string,
      storePassword: string,
      isLive: boolean,
    );

    init(data: SSLCommerzInitData): Promise<SSLCommerzResponse>;
    validate(data: { val_id: string }): Promise<SSLCommerzResponse>;
  }

  export default SSLCommerzPayment;
}
