import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import * as StudentController from './students.controller';

export const studentsRouter = Router();

studentsRouter.use(authenticate);

studentsRouter.get('/', StudentController.listStudents);
studentsRouter.get('/:id', StudentController.getStudent);
studentsRouter.post('/', StudentController.createStudent);
studentsRouter.patch('/:id', StudentController.updateStudent);
studentsRouter.patch('/:id/deactivate', StudentController.deactivateStudent);
