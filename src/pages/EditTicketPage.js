/* eslint-disable no-return-assign */
/* eslint-disable no-nested-ternary */
/* eslint-disable class-methods-use-this */
/* eslint-disable react/no-unused-state */
/* eslint-disable no-unused-vars */
/* eslint-disable react/destructuring-assignment */
import React, { Component, useRef } from 'react';
import ReactToPrint, { PrintContextConsumer } from 'react-to-print';
import PrintIcon from '@material-ui/icons/Print';
import Alert from '@material-ui/lab/Alert';
import { withTheme, withStyles } from '@material-ui/core/styles';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import {
  Grid,
  Paper,
  Typography,
  Divider,
  IconButton,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Chip,
  MenuItem,
  TextField,
} from '@material-ui/core';
import {
  journalize,
  TextInput,
  PublishedComponent,
  FormattedMessage,
  formatMessage,
  formatMessageWithValues,
} from '@openimis/fe-core';
import { injectIntl } from 'react-intl';
import _ from 'lodash';
import { Save } from '@material-ui/icons';
import {
  closeTicket, updateTicket, fetchTicket, resolveGrievance, sendBackTicket, reopenTicket,
} from '../actions';
import {
  EMPTY_STRING,
  LEGACY_REPORTER_TYPE,
  MODULE_NAME,
  RIGHT_TICKET_ASSIGN,
  RIGHT_TICKET_CLOSE,
  RIGHT_TICKET_EDIT,
  RIGHT_TICKET_REOPEN,
  RIGHT_TICKET_RESOLVE,
  TICKET_STATUSES,
} from '../constants';
import TicketPrintTemplate from '../components/TicketPrintTemplate';
import GrievantTypePicker from '../pickers/GrievantTypePicker';
import ExternalReporterFields from '../components/ExternalReporterFields';
import {
  clearExternalReporterFields,
  externalReporterValidationErrorIds,
  getReporterType,
  isExternalReporterType,
  isHouseholdReporterType,
  isLegacyReporterType,
  parseSerializedReporter,
  HOUSEHOLD_REPORTER_TYPE,
} from '../utils/externalReporter';
import HouseholdComplainantPicker from '../pickers/HouseholdComplainantPicker';
import { isAppChannel } from '../pickers/ChannelPicker';
import HouseholdComplainantFields from '../components/HouseholdComplainantFields';
import LegacyHouseholdComplainantPicker from '../pickers/LegacyHouseholdComplainantPicker';
import LegacyHouseholdComplainantFields from '../components/LegacyHouseholdComplainantFields';

const styles = (theme) => ({
  paper: theme.paper.paper,
  tableTitle: theme.table.title,
  item: theme.paper.item,
  fullHeight: {
    height: '100%',
  },
  descriptionHelperAlert: {
    marginTop: theme.spacing(1),
  },
  statusActions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: theme.spacing(1),
  },
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(2),
    padding: theme.spacing(2),
  },
  headerTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.5),
  },
});

const PAYMENT_WINDOW_LABELS = {
  JAN_FEB: 'Jan - Feb',
  MAR_APR: 'Mar - Apr',
  MAY_JUN: 'May - Jun',
  JUL_AUG: 'Jul - Aug',
  SEP_OCT: 'Sep - Oct',
  NOV_DEC: 'Nov - Dec',
};

/** The local calendar day of a backend timestamp, which is UTC without a zone: "2026-11-16". */
const localDay = (timestamp) => {
  if (!timestamp) return null;
  const date = new Date(/Z|[+-]\d\d:?\d\d$/.test(timestamp) ? timestamp : `${timestamp}Z`);
  if (Number.isNaN(date.getTime())) return timestamp.slice(0, 10);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/** The staff member who recorded the grievance: "Rijo Lawrence (RHOS0011)", or the username alone. */
const filedByLabel = (user) => {
  if (!user) return EMPTY_STRING;
  const name = [user.otherNames, user.lastName].filter(Boolean).join(' ');
  return name ? `${name} (${user.username})` : user.username || EMPTY_STRING;
};

class EditTicketPage extends Component {
  constructor(props) {
    super(props);
    this.state = {
      stateEdited: props.ticket,
      comments: props.comments,
      reporter: {},
      benefitPlan: null,
      grievanceConfig: {},
      validationErrors: [],
      // the open action dialog: null, 'resolve', 'close' or 'sendBack'
      dialog: null,
      dialogText: EMPTY_STRING,
      outcome: EMPTY_STRING,
      complainantInformed: EMPTY_STRING,
    };
  }

  componentDidMount() {
    if (this.props.edited_id) {
      this.setState({ grievanceConfig: this.props.grievanceConfig });
      this.setState({ stateEdited: this.props.ticket });
      if (this.props.ticket?.reporter) {
        this.setState({ reporter: parseSerializedReporter(this.props.ticket.reporter) ?? {} });
      }
    }
  }

  // eslint-disable-next-line no-unused-vars
  componentDidUpdate(prevPops, prevState, snapshort) {
    if (prevPops.submittingMutation && !this.props.submittingMutation) {
      this.props.journalize(this.props.mutation);
    }
  }

  hasRight = (right) => (this.props.rights || []).includes(right);

  canEditTicket = () => this.hasRight(RIGHT_TICKET_EDIT);

  status = () => this.props.ticket?.status;

  // Each status change is an action with its own right; the status field itself is read-only.
  //   Received/Open -> Start work (edit)   In progress -> Resolve (resolve), Close (resolve + close)
  //   Resolved -> Confirm and close, Send back (close)   Closed -> Reopen (reopen)
  statusActions = () => {
    const status = this.status();
    const can = (...rights) => rights.every(this.hasRight);
    if ([TICKET_STATUSES.RECEIVED, TICKET_STATUSES.OPEN].includes(status)) {
      return can(RIGHT_TICKET_EDIT) ? [{ id: 'startWork', primary: true, run: this.startWork }] : [];
    }
    if (status === TICKET_STATUSES.IN_PROGRESS) {
      return [
        can(RIGHT_TICKET_RESOLVE) && { id: 'resolve', primary: true, run: () => this.openDialog('resolve') },
        can(RIGHT_TICKET_RESOLVE, RIGHT_TICKET_CLOSE)
          && { id: 'closeDirect', run: () => this.openDialog('close') },
      ].filter(Boolean);
    }
    if (status === TICKET_STATUSES.RESOLVED) {
      return can(RIGHT_TICKET_CLOSE)
        ? [
          { id: 'confirmClose', primary: true, run: () => this.openDialog('close') },
          { id: 'sendBack', run: () => this.openDialog('sendBack') },
        ]
        : [];
    }
    if (status === TICKET_STATUSES.CLOSED) {
      return can(RIGHT_TICKET_REOPEN) ? [{ id: 'reopen', run: this.reopen }] : [];
    }
    return [];
  };

  reopen = () => {
    this.props.reopenTicket(this.props.ticket.id, this.mutationLabel('reopenTicket.mutation.label'));
  };

  resolutionOutcomes = () => this.props.grievanceConfig?.resolutionOutcomes ?? [];

  mutationLabel = (key) => formatMessageWithValues(
    this.props.intl,
    MODULE_NAME,
    key,
    { code: this.props.ticket?.code ?? EMPTY_STRING },
  );

  openDialog = (dialog) => this.setState({
    dialog,
    dialogText: EMPTY_STRING,
    outcome: this.resolutionOutcomes().length === 1 ? this.resolutionOutcomes()[0].code : EMPTY_STRING,
    complainantInformed: EMPTY_STRING,
  });

  closeDialog = () => this.setState({ dialog: null });

  startWork = () => {
    this.props.updateTicket(
      { ...this.props.ticket, status: TICKET_STATUSES.IN_PROGRESS },
      this.mutationLabel('startWork.mutation.label'),
    );
  };

  dialogComplete = () => {
    const { dialog, dialogText, outcome } = this.state;
    if (!dialogText.trim()) return false;
    return dialog !== 'resolve' || !!outcome;
  };

  confirmDialog = () => {
    const { ticket, user } = this.props;
    const {
      dialog, dialogText, outcome, complainantInformed,
    } = this.state;
    if (!this.dialogComplete()) return;
    const text = dialogText.trim();
    if (dialog === 'resolve') {
      this.props.resolveGrievance(
        ticket.id,
        text,
        outcome,
        complainantInformed.trim(),
        this.mutationLabel('resolveTicket.mutation.label'),
      );
    } else if (dialog === 'sendBack') {
      this.props.sendBackTicket(ticket.id, text, this.mutationLabel('sendBackTicket.mutation.label'));
    } else if (dialog === 'close') {
      // only the closing comment: unsaved edits on the form are not slipped in with the close
      this.props.closeTicket(
        { id: ticket.id },
        text,
        user,
        'user',
        this.mutationLabel('closeTicket.mutation.label'),
      );
    }
    this.setState({ dialog: null });
  };

  persistTicket = () => {
    this.props.updateTicket(
      // an edit never changes the status: that is what the actions are for
      { ...this.state.stateEdited, status: this.props.ticket?.status },
      `updated ticket ${this.state.stateEdited.code}`,
    );
  };

  save = () => {
    const validationErrors = isExternalReporterType(getReporterType(this.state.stateEdited))
      ? externalReporterValidationErrorIds(this.state.stateEdited)
      : [];
    if (validationErrors.length > 0) {
      this.setState({ validationErrors });
      return;
    }
    this.persistTicket();
  };

  // Region › District › Ward › Village, as far down as was recorded
  locationLabel = () => {
    const ticket = this.props.ticket ?? {};
    return [ticket.region, ticket.district, ticket.ward, ticket.village]
      .map((location) => location?.name)
      .filter(Boolean)
      .join(' › ');
  };

  // The grievance's code and status, with every action allowed now, at the top of the page.
  renderHeader = (readOnly) => {
    const { classes, ticket } = this.props;
    const closed = ticket?.status === TICKET_STATUSES.CLOSED;
    const actions = readOnly && !closed ? [] : this.statusActions();
    return (
      <Paper className={`${classes.paper} ${classes.header}`} data-testid="grievance-header">
        <div className={classes.headerTitle}>
          <Typography variant="h6" component="h1">{ticket?.code ?? EMPTY_STRING}</Typography>
          {ticket?.status && (
            <Chip
              size="small"
              color="primary"
              variant="outlined"
              label={formatMessage(this.props.intl, MODULE_NAME, `ticket.ticketStatus.${ticket.status}`)}
            />
          )}
        </div>
        {actions.length > 0 && (
          <div className={classes.statusActions} data-testid="grievance-status-actions">
            {actions.map((action) => (
              <Button
                key={action.id}
                data-testid={`grievance-action-${action.id}`}
                color="primary"
                variant={action.primary ? 'contained' : 'outlined'}
                onClick={action.run}
                disabled={this.props.submittingMutation}
              >
                <FormattedMessage module={MODULE_NAME} id={`ticket.action.${action.id}`} />
              </Button>
            ))}
          </div>
        )}
      </Paper>
    );
  };

  // What Resolve recorded (backend json_ext.resolution) and the comment marked as the resolution.
  resolutionRecord = () => {
    const { ticket } = this.props;
    let jsonExt = ticket?.jsonExt ?? {};
    if (typeof jsonExt === 'string') {
      try {
        jsonExt = JSON.parse(jsonExt);
      } catch (e) {
        jsonExt = {};
      }
    }
    const recorded = jsonExt?.resolution ?? {};
    const note = (this.props.comments ?? []).find((comment) => comment.isResolution)?.comment;
    const outcome = this.resolutionOutcomes().find((item) => item.code === recorded.outcome)?.label
      ?? recorded.outcome;
    return {
      outcome,
      resolvedBy: recorded.resolved_by,
      resolvedOn: localDay(recorded.resolved_at),
      complainantInformed: recorded.complainant_informed,
      note,
    };
  };

  // Read-only: the resolution is recorded with Resolve and Close, never typed here.
  renderResolution = () => {
    const { classes, intl, ticket } = this.props;
    const label = (key) => formatMessage(intl, MODULE_NAME, key);
    const done = [TICKET_STATUSES.RESOLVED, TICKET_STATUSES.CLOSED].includes(ticket?.status);
    if (!done) {
      return (
        <Grid item xs={12} className={classes.item}>
          <Typography variant="body2" color="textSecondary" data-testid="grievance-resolution-none">
            {label('ticket.resolution.none')}
          </Typography>
        </Grid>
      );
    }
    const record = this.resolutionRecord();
    const field = (key, value, xs = 3) => (
      <Grid item xs={12} sm={6} md={xs} className={classes.item} key={key}>
        <TextInput
          module={MODULE_NAME}
          label={`ticket.resolution.${key}`}
          value={value || EMPTY_STRING}
          onChange={() => null}
          readOnly
        />
      </Grid>
    );
    return (
      <>
        {field('outcome', record.outcome)}
        {field('resolvedBy', record.resolvedBy)}
        {field('resolvedOn', record.resolvedOn)}
        {field('complainantInformed', record.complainantInformed)}
        <Grid item xs={12} className={classes.item}>
          <TextInput
            module={MODULE_NAME}
            label="ticket.resolution.note"
            value={record.note || label('ticket.resolution.noteHidden')}
            onChange={() => null}
            multiline
            readOnly
          />
        </Grid>
      </>
    );
  };

  renderDialog = () => {
    const {
      dialog, dialogText, outcome, complainantInformed,
    } = this.state;
    const direct = dialog === 'close' && this.status() !== TICKET_STATUSES.RESOLVED;
    const keys = {
      resolve: {
        title: 'ticket.resolve.dialog.title',
        prompt: 'ticket.resolve.dialog.prompt',
        text: 'ticket.resolve.dialog.comment',
        confirm: 'ticket.action.resolve',
      },
      close: {
        title: 'ticket.closing.dialog.title',
        prompt: direct ? 'ticket.closing.dialog.promptDirect' : 'ticket.closing.dialog.prompt',
        text: 'ticket.closing.dialog.comment',
        confirm: 'ticket.closing.dialog.confirm',
      },
      sendBack: {
        title: 'ticket.sendBack.dialog.title',
        prompt: 'ticket.sendBack.dialog.prompt',
        text: 'ticket.sendBack.dialog.reason',
        confirm: 'ticket.action.sendBack',
      },
    }[dialog];
    const label = (key) => formatMessage(this.props.intl, MODULE_NAME, key);
    return (
      <>
        <DialogTitle>
          <FormattedMessage module={MODULE_NAME} id={keys.title} />
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" style={{ marginBottom: 12 }}>
            <FormattedMessage module={MODULE_NAME} id={keys.prompt} />
          </Typography>
          <TextField
            label={label(keys.text)}
            value={dialogText}
            onChange={(e) => this.setState({ dialogText: e.target.value })}
            required
            multiline
            minRows={4}
            fullWidth
            autoFocus
            inputProps={{ 'data-testid': 'grievance-dialog-text' }}
          />
          {dialog === 'resolve' && (
            <>
              <TextField
                select
                label={label('ticket.resolve.dialog.outcome')}
                value={outcome}
                onChange={(e) => this.setState({ outcome: e.target.value })}
                required
                fullWidth
                margin="normal"
                inputProps={{ 'data-testid': 'grievance-dialog-outcome' }}
              >
                {this.resolutionOutcomes().map((o) => (
                  <MenuItem key={o.code} value={o.code}>{o.label}</MenuItem>
                ))}
              </TextField>
              <TextField
                label={label('ticket.resolve.dialog.informed')}
                value={complainantInformed}
                onChange={(e) => this.setState({ complainantInformed: e.target.value })}
                fullWidth
                margin="normal"
              />
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={this.closeDialog}>
            <FormattedMessage module={MODULE_NAME} id="ticket.action.cancel" />
          </Button>
          <Button
            data-testid="grievance-dialog-confirm"
            onClick={this.confirmDialog}
            color="primary"
            variant="contained"
            disabled={!this.dialogComplete()}
          >
            <FormattedMessage module={MODULE_NAME} id={keys.confirm} />
          </Button>
        </DialogActions>
      </>
    );
  };

  updateAttribute = (k, v) => {
    this.setState((state) => ({
      validationErrors: [],
      stateEdited: { ...state.stateEdited, [k]: v },
    }));
  };

  updateTypeOfGrievant = (field, value) => {
    this.setState((state) => {
      const reporterType = value || null;
      const nextTicket = {
        ...state.stateEdited,
        reporter: null,
        reporterId: null,
        reporterType,
        reporterTypeName: reporterType,
      };
      return {
        validationErrors: [],
        benefitPlan: null,
        reporter: {},
        stateEdited: isExternalReporterType(reporterType)
          ? nextTicket
          : clearExternalReporterFields(nextTicket),
      };
    });
  };

  updateBenefitPlan = (field, value) => {
    this.setState((state) => ({
      validationErrors: [],
      benefitPlan: value,
      stateEdited: {
        ...state.stateEdited,
        reporter: null,
        reporterHousehold: null,
        reporterType: 'beneficiary',
        reporterTypeName: 'beneficiary',
      },
    }));
  };

  updateHousehold = (household) => {
    const type = household ? HOUSEHOLD_REPORTER_TYPE : 'beneficiary';
    this.setState((state) => ({
      validationErrors: [],
      stateEdited: {
        ...state.stateEdited,
        reporter: household,
        reporterHousehold: household,
        reporterType: type,
        reporterTypeName: type,
      },
    }));
  };

  updateLegacyHousehold = (household) => {
    this.setState((state) => ({
      validationErrors: [],
      stateEdited: {
        ...state.stateEdited,
        reporter: household,
        reporterLegacyHousehold: household,
        reporterType: LEGACY_REPORTER_TYPE,
        reporterTypeName: LEGACY_REPORTER_TYPE,
      },
    }));
  };

  updateExternalReporter = (ticket) => {
    this.setState({
      validationErrors: [],
      stateEdited: ticket,
    });
  };

  extractFieldFromJsonExt = (reporter, field) => {
    if (reporter) {
      if (reporter.jsonExt) {
        return reporter.jsonExt[field] || '';
      }
      return '';
    }
    return '';
  };

  doesTicketChange = () => {
    const { ticket } = this.props;
    const { stateEdited } = this.state;
    return !_.isEqual(ticket, stateEdited);
  };

  getTicketJsonExt = () => {
    const jsonExt = this.state.stateEdited?.jsonExt;
    if (!jsonExt) return {};
    if (typeof jsonExt === 'string') {
      try {
        return JSON.parse(jsonExt);
      } catch (e) {
        return {};
      }
    }
    return jsonExt;
  };

  getPaymentWindowLabel = () => {
    const paymentWindow = this.getTicketJsonExt().paymentWindow;
    return PAYMENT_WINDOW_LABELS[paymentWindow] || paymentWindow || EMPTY_STRING;
  };

  render() {
    const {
      classes,
      titleone = ' Ticket.ComplainantInformation',
      titletwo = ' Ticket.DescriptionOfEvents',
      titlethree = ' Ticket.Resolution',
      titleParams = { label: EMPTY_STRING },
      grievanceConfig,
    } = this.props;

    const propsReadOnly = this.props.readOnly;

    const {
      stateEdited, reporter, comments, benefitPlan, validationErrors,
    } = this.state;
    const reporterType = getReporterType(stateEdited);
    const isHousehold = isHouseholdReporterType(reporterType);
    const isLegacy = isLegacyReporterType(reporterType);
    const grievantType = isHousehold ? 'beneficiary' : isLegacy ? LEGACY_REPORTER_TYPE : reporterType;
    const reporterPickerValue = typeof stateEdited.reporter === 'string'
      ? reporter
      : stateEdited.reporter || reporter;
    const ticketJsonExt = this.getTicketJsonExt();
    const paymentWindowLabel = this.getPaymentWindowLabel();
    return (
      <div className={classes.page}>
        {this.renderHeader(propsReadOnly)}
        <Grid container>
          <Grid item xs={12}>
            <Paper className={classes.paper}>
              <Grid container className={classes.tableTitle}>
                <Grid item xs={8} className={classes.tableTitle}>
                  <Typography>
                    <FormattedMessage module={MODULE_NAME} id={titleone} values={titleParams} />
                  </Typography>
                </Grid>
              </Grid>
              <Grid container className={classes.item}>
                <Grid item xs={12} sm={6} md={3} className={classes.item}>
                  <GrievantTypePicker
                    module={MODULE_NAME}
                    label="type"
                    readOnly={propsReadOnly}
                    withNull
                    value={(grievantType ?? '').toString().replace(/\s+/g, '')}
                    onChange={(v) => this.updateTypeOfGrievant('grievantType', v)}
                    withLabel
                  />
                </Grid>
                {reporterType === 'individual' && (
                <>
                  {!propsReadOnly && (
                  <Grid item xs={12} sm={6} md={3} className={classes.item}>
                    <PublishedComponent
                      pubRef="socialProtection.BenefitPlanPicker"
                      withNull
                      label="socialProtection.benefitPlan"
                      value={benefitPlan}
                      onChange={(v) => this.updateBenefitPlan('benefitPlan', v)}
                      readOnly={propsReadOnly}
                    />
                  </Grid>
                  )}
                  <Grid item xs={12} sm={6} md={3} className={classes.item}>
                    <PublishedComponent
                      pubRef="individual.IndividualPicker"
                      value={reporterPickerValue}
                      onChange={(v) => this.updateAttribute('reporter', v)}
                      label="Complainant"
                      benefitPlan={benefitPlan}
                      readOnly={propsReadOnly}
                    />
                  </Grid>
                </>
                )}
                {grievantType === 'beneficiary' && (
                <>
                  {!propsReadOnly && (
                  <Grid item xs={12} sm={6} md={3} className={classes.item}>
                    <PublishedComponent
                      pubRef="socialProtection.BenefitPlanPicker"
                      type="EVERY_TYPE"
                      withNull
                      label="socialProtection.benefitPlan"
                      value={benefitPlan}
                      onChange={(v) => this.updateBenefitPlan('benefitPlan', v)}
                      readOnly={propsReadOnly}
                    />
                  </Grid>
                  )}
                  {!propsReadOnly && benefitPlan?.type === 'GROUP' && (
                  <Grid item xs={12} sm={6} md={4} className={classes.item}>
                    <HouseholdComplainantPicker
                      value={stateEdited.reporterHousehold || null}
                      label="Complainant"
                      onChange={this.updateHousehold}
                      benefitPlan={benefitPlan}
                    />
                  </Grid>
                  )}
                  {((benefitPlan && benefitPlan.type !== 'GROUP') || (propsReadOnly && !isHousehold)) && (
                  <Grid item xs={12} sm={6} md={3} className={classes.item}>
                    <PublishedComponent
                      pubRef="socialProtection.BeneficiaryPicker"
                      onChange={(v) => this.updateAttribute('reporter', v)}
                      readOnly={propsReadOnly}
                      value={propsReadOnly ? {
                        individual: {
                          firstName: stateEdited.reporterFirstName,
                          lastName: stateEdited.reporterLastName,
                          dob: stateEdited.reporterDob,
                        },
                      } : stateEdited.reporter}
                      benefitPlan={benefitPlan}
                      module={MODULE_NAME}
                    />
                  </Grid>
                  )}
                </>
                )}
                {isLegacy && !propsReadOnly && (
                <Grid item xs={12} sm={6} md={5} className={classes.item}>
                  <LegacyHouseholdComplainantPicker
                    value={stateEdited.reporterLegacyHousehold || null}
                    label="Complainant"
                    onChange={this.updateLegacyHousehold}
                  />
                </Grid>
                )}
                {reporterType === 'user' && (
                <Grid item xs={12} sm={6} md={3} className={classes.item}>
                  <PublishedComponent
                    pubRef="admin.UserPicker"
                    value={reporterPickerValue}
                    module="core"
                    onChange={(v) => this.updateAttribute('reporter', v)}
                    readOnly={propsReadOnly}
                  />
                </Grid>
                )}
                {isExternalReporterType(reporterType) && (
                <ExternalReporterFields
                  value={stateEdited}
                  onChange={this.updateExternalReporter}
                  readOnly={propsReadOnly}
                  errors={validationErrors}
                />
                )}
              </Grid>
              <Divider />
              <Grid container className={classes.item}>
                {reporterType === 'individual' && (
                <>
                  <Grid item xs={4} className={classes.item}>
                    <TextInput
                      module={MODULE_NAME}
                      label="ticket.name"
                      value={reporter && reporter.individual
                        ? `${reporter.individual.firstName} ${reporter.individual.lastName} ${reporter.individual.dob}`
                        : reporter
                          ? `${reporter.firstName} ${reporter.lastName} ${reporter.dob}`
                          : EMPTY_STRING}
                      onChange={(v) => this.updateAttribute('name', v)}
                      required={false}
                      readOnly
                    />
                  </Grid>
                  <Grid item xs={4} className={classes.item}>
                    <TextInput
                      module={MODULE_NAME}
                      label="ticket.phone"
                      value={!!stateEdited && !!stateEdited.reporter
                        ? this.extractFieldFromJsonExt(reporter, 'phone')
                        : EMPTY_STRING}
                      onChange={(v) => this.updateAttribute('phone', v)}
                      required={false}
                      readOnly
                    />
                  </Grid>
                  <Grid item xs={4} className={classes.item}>
                    <TextInput
                      module={MODULE_NAME}
                      label="ticket.email"
                      value={!!stateEdited && !!stateEdited.reporter
                        ? this.extractFieldFromJsonExt(reporter, 'email')
                        : EMPTY_STRING}
                      onChange={(v) => this.updateAttribute('email', v)}
                      required={false}
                      readOnly
                    />
                  </Grid>
                </>
                )}
                {isLegacy && (
                <LegacyHouseholdComplainantFields
                  household={stateEdited.reporterLegacyHousehold}
                  className={classes.item}
                />
                )}
                {isHousehold && (
                <HouseholdComplainantFields
                  household={stateEdited.reporterHousehold}
                  className={classes.item}
                />
                )}
                {reporterType === 'beneficiary' && propsReadOnly && (
                <PublishedComponent
                  pubRef="socialProtection.BeneficiaryPicker"
                  onChange={(v) => this.updateAttribute('reporter', v)}
                  readOnly
                  value={
                    {
                      individual: {
                        firstName: stateEdited.reporterFirstName,
                        lastName: stateEdited.reporterLastName,
                        dob: stateEdited.reporterDob,
                      },
                    }
                  }
                  module={MODULE_NAME}
                />
                )}
              </Grid>
            </Paper>
          </Grid>
        </Grid>

        <Grid container>
          <Grid item xs={12}>
            <Paper className={classes.paper}>
              <Grid container className={classes.tableTitle} alignItems="center">
                <Grid item xs={8} className={classes.tableTitle}>
                  <Typography>
                    <FormattedMessage
                      module={MODULE_NAME}
                      id={titletwo}
                      values={titleParams}
                    />
                  </Typography>
                </Grid>
                <Grid item xs={4} style={{ textAlign: 'right' }}>
                  <ReactToPrint content={() => this.componentRef}>
                    <PrintContextConsumer>
                      {({ handlePrint }) => (
                        <IconButton
                          variant="contained"
                          component="label"
                          onClick={handlePrint}
                        >
                          <PrintIcon />
                        </IconButton>
                      )}
                    </PrintContextConsumer>
                  </ReactToPrint>
                </Grid>
              </Grid>
              <Divider />
              <Grid container className={classes.item}>
                <Grid item xs={6} className={classes.item}>
                  <PublishedComponent
                    pubRef="grievanceSocialProtection.DropDownCategoryPicker"
                    value={stateEdited.category}
                    onChange={(v) => this.updateAttribute('category', v)}
                    required
                    readOnly={propsReadOnly}
                  />
                </Grid>
                <Grid item xs={6} className={classes.item}>
                  <PublishedComponent
                    pubRef="grievanceSocialProtection.TicketTypePicker"
                    label="ticket.title"
                    value={stateEdited.title}
                    onChange={(v) => this.updateAttribute('title', v)}
                    required
                    withNull
                    readOnly={propsReadOnly}
                  />
                </Grid>
                <Grid item xs={6} className={classes.item}>
                  <PublishedComponent
                    pubRef="core.DatePicker"
                    label="ticket.dateOfIncident"
                    value={stateEdited.dateOfIncident}
                    required={false}
                    onChange={(v) => this.updateAttribute('dateOfIncident', v)}
                    readOnly={propsReadOnly}
                    maxDate={new Date()}
                  />
                </Grid>
                <Grid item xs={6} className={classes.item}>
                  <PublishedComponent
                    pubRef="grievanceSocialProtection.TicketStatusPicker"
                    value={this.props.ticket?.status}
                    onChange={() => null}
                    required={false}
                    readOnly
                  />
                </Grid>
                <Grid item xs={12} className={classes.item}>
                  <TextInput
                    module={MODULE_NAME}
                    label="ticket.location"
                    value={this.locationLabel() || formatMessage(this.props.intl, MODULE_NAME, 'ticket.location.none')}
                    onChange={() => null}
                    readOnly
                  />
                </Grid>
                <Grid item xs={6} className={classes.item}>
                  <TextInput
                    module={MODULE_NAME}
                    label="ticket.filedBy"
                    value={filedByLabel(stateEdited.userCreated)}
                    onChange={() => null}
                    required={false}
                    readOnly
                  />
                </Grid>
                <Grid item xs={6} className={classes.item}>
                  <PublishedComponent
                    pubRef="core.DatePicker"
                    label="ticket.dateFiled"
                    value={localDay(stateEdited.dateCreated)}
                    onChange={() => null}
                    required={false}
                    readOnly
                  />
                </Grid>
                {!!paymentWindowLabel && (
                <Grid item xs={6} className={classes.item}>
                  <TextInput
                    module={MODULE_NAME}
                    label="ticket.paymentWindow"
                    value={paymentWindowLabel}
                    onChange={() => null}
                    required={false}
                    readOnly
                  />
                </Grid>
                )}
                {!!ticketJsonExt.paymentYear && (
                <Grid item xs={6} className={classes.item}>
                  <TextInput
                    module={MODULE_NAME}
                    label="ticket.paymentYear"
                    value={String(ticketJsonExt.paymentYear)}
                    onChange={() => null}
                    required={false}
                    readOnly
                  />
                </Grid>
                )}
                <Grid item xs={6} className={classes.item}>
                  <PublishedComponent
                    pubRef="grievanceSocialProtection.TicketPriorityPicker"
                    value={stateEdited.priority}
                    onChange={(v) => this.updateAttribute('priority', v)}
                    required={false}
                    readOnly
                  />
                </Grid>
                <Grid item xs={6} className={classes.item}>
                  <PublishedComponent
                    pubRef="grievanceSocialProtection.ChannelPicker"
                    formOnly
                    value={stateEdited.channel}
                    onChange={(v) => this.updateAttribute('channel', v)}
                    required
                    // a grievance that came in through the mobile app or USSD keeps that channel
                    readOnly={propsReadOnly || isAppChannel(this.props.ticket?.channel)}
                  />
                </Grid>
                {/* choosing the handler is the assign right's (127008): nobody else sees the picker */}
                {this.hasRight(RIGHT_TICKET_ASSIGN) && (
                  <Grid item xs={6} className={classes.item}>
                    <PublishedComponent
                      pubRef="admin.UserPicker"
                      value={stateEdited.attendingStaff}
                      module="core"
                      label={formatMessage(this.props.intl, MODULE_NAME, 'ticket.handledBy')}
                      onChange={(v) => this.updateAttribute('attendingStaff', v)}
                      readOnly={propsReadOnly}
                    />
                  </Grid>
                )}
                <Grid item xs={6} className={classes.item}>
                  <TextInput
                    module={MODULE_NAME}
                    label="ticket.consentGiven"
                    value={stateEdited.consentGiven ? 'Yes' : 'No'}
                    onChange={() => null}
                    required={false}
                    readOnly
                  />
                  <Typography variant="caption" color="textSecondary">
                    <FormattedMessage module={MODULE_NAME} id="ticket.consent.message" />
                  </Typography>
                </Grid>
                <Grid item xs={12} className={classes.item}>
                  <TextInput
                    label="ticket.description"
                    value={stateEdited.description}
                    onChange={(v) => this.updateAttribute('description', v)}
                    required={false}
                    readOnly
                    multiline
                    minRows={3}
                  />
                  <Alert severity="info" className={classes.descriptionHelperAlert}>
                    <FormattedMessage module={MODULE_NAME} id="ticket.description.helperText" />
                  </Alert>
                </Grid>
              </Grid>
            </Paper>
          </Grid>
        </Grid>

        <Grid container>
          <Grid item xs={12}>
            <Paper className={classes.paper}>
              <Grid container className={classes.tableTitle}>
                <Grid item xs={12} className={classes.tableTitle}>
                  <Typography>
                    <FormattedMessage
                      module={MODULE_NAME}
                      id={titlethree}
                      values={titleParams}
                    />
                  </Typography>
                </Grid>
              </Grid>
              <Divider />
              <Grid container className={classes.item}>
                {this.renderResolution()}
                <Grid item xs={11} className={classes.item} />
                {this.canEditTicket() && (
                  <Grid item xs={1} className={classes.item}>
                    <IconButton
                      data-testid="grievance-save"
                      variant="contained"
                      component="label"
                      color="primary"
                      onClick={this.save}
                      disabled={
                        propsReadOnly
                        || !this.doesTicketChange()
                      }
                    >
                      <Save />
                    </IconButton>
                  </Grid>
                )}
              </Grid>
            </Paper>
          </Grid>
        </Grid>
        <div style={{ display: 'none' }}>
          <TicketPrintTemplate
            ref={(el) => (this.componentRef = el)}
            ticket={stateEdited}
            reporter={reporter}
            comments={comments}
          />
        </div>

        <Dialog
          open={!!this.state.dialog}
          onClose={this.closeDialog}
          fullWidth
          maxWidth="sm"
        >
          {this.state.dialog && this.renderDialog()}
        </Dialog>
      </div>
    );
  }
}

// eslint-disable-next-line no-unused-vars
const mapStateToProps = (state, props) => ({
  submittingMutation: state.grievanceSocialProtection.submittingMutation,
  mutation: state.grievanceSocialProtection.mutation,
  fetchingTicket: state.grievanceSocialProtection.fetchingTicket,
  errorTicket: state.grievanceSocialProtection.errorTicket,
  fetchedTicket: state.grievanceSocialProtection.fetchedTicket,
  ticket: state.grievanceSocialProtection.ticket,
  grievanceConfig: state.grievanceSocialProtection.grievanceConfig,
  comments: state.grievanceSocialProtection.ticketComments,
  user: state.core?.user ?? null,
  rights: state.core?.user?.i_user?.rights ?? [],
});

const mapDispatchToProps = (dispatch) => bindActionCreators(
  {
    fetchTicket, updateTicket, closeTicket, resolveGrievance, sendBackTicket, reopenTicket, journalize,
  },
  dispatch,
);

export default withTheme(
  withStyles(styles)(
    connect(mapStateToProps, mapDispatchToProps)(injectIntl(EditTicketPage)),
  ),
);
