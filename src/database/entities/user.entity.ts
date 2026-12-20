import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToMany,
  OneToMany,
  JoinTable,
} from 'typeorm';
import { Role } from '../../common/enums';
import { CategoryEntity } from './category.entity';
import { RequestEntity } from './request.entity';
import { AssignmentEntity } from './assignment.entity';
import { HistoryEntity } from './history.entity';
import { FeedbackEntity } from './feedback.entity';

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 80 })
  fullName: string;

  @Column({ unique: true, length: 254 })
  email: string;

  @Column({ select: false })
  passwordHash: string;

  @Column({ type: 'enum', enum: Role, enumName: 'fixflow_role' })
  role: Role;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @ManyToMany(() => CategoryEntity, category => category.technicians)
  @JoinTable({
    name: 'technician_categories',
    joinColumn: { name: 'technicianId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'categoryId', referencedColumnName: 'id' },
  })
  categories: CategoryEntity[];

  @OneToMany(() => RequestEntity, request => request.requester)
  submittedRequests: RequestEntity[];

  @OneToMany(() => RequestEntity, request => request.assignedTechnician)
  assignedRequests: RequestEntity[];

  @OneToMany(() => AssignmentEntity, assignment => assignment.technician)
  assignments: AssignmentEntity[];

  @OneToMany(() => HistoryEntity, history => history.actor)
  historyEntries: HistoryEntity[];

  @OneToMany(() => FeedbackEntity, feedback => feedback.requester)
  feedbackGiven: FeedbackEntity[];
}
