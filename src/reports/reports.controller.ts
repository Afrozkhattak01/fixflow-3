import { Controller, Get } from '@nestjs/common';
import { CurrentUser, Roles } from '../common/decorators';
import { Role } from '../common/enums';
import { AuthUser } from '../common/http';
import { ReportsService } from './reports.service';

@Controller()
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser) {
    return this.reports.dashboard(user);
  }

  @Roles(Role.DISPATCHER) @Get('reports/technicians')
  technicians() {
    return this.reports.technicianRatings();
  }
}
