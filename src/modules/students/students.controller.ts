import { createHandler } from '../../utils/handler';
import { ResponseHelpers } from '../../utils/api-response';
import {
  createStudentSchema,
  updateStudentSchema,
  studentIdParamSchema,
  listStudentsQuerySchema,
} from './students.schema';
import * as StudentService from './students.service';

export const listStudents = createHandler(
  { query: listStudentsQuerySchema },
  async (req, res) => {
    const { students, total, page, limit, pages } = await StudentService.listStudents(
      req.owner!.id,
      req.query,
    );
    ResponseHelpers.paginated(res, 'Students fetched.', students, { page, limit, total, pages });
  },
);

export const getStudent = createHandler(
  { params: studentIdParamSchema },
  async (req, res) => {
    const student = await StudentService.getStudent(req.owner!.id, req.params.id);
    ResponseHelpers.ok(res, 'Student fetched.', student);
  },
);

export const createStudent = createHandler(
  { body: createStudentSchema },
  async (req, res) => {
    const student = await StudentService.createStudent(req.owner!.id, req.body);
    ResponseHelpers.created(res, 'Student added.', student);
  },
);

export const updateStudent = createHandler(
  { params: studentIdParamSchema, body: updateStudentSchema },
  async (req, res) => {
    const student = await StudentService.updateStudent(req.owner!.id, req.params.id, req.body);
    ResponseHelpers.updated(res, 'Student updated.', student);
  },
);

export const deactivateStudent = createHandler(
  { params: studentIdParamSchema },
  async (req, res) => {
    await StudentService.deactivateStudent(req.owner!.id, req.params.id);
    ResponseHelpers.deleted(res, 'Student deactivated.');
  },
);
