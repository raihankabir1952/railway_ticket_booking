import express, { type Request, type Response } from 'express';

export const availabilityRouter = express.Router();

availabilityRouter.get('/', (req: Request, res: Response) => {
  res.send('railway server running');
});

availabilityRouter.get('/events', (req:Request, res: Response) =>{
    res.send({message:'tom tom'})
})
// mount the router on an app
// app.use('/calendar', router);